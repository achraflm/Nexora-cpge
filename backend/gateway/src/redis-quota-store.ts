import { createClient } from '@redis/client'

export interface QuotaPolicy {
  limit: number
  windowMs: number
}

export interface QuotaStore {
  consume(key: string, policy: QuotaPolicy): Promise<{ allowed: boolean; resetAfterMs: number }>
}

// Fixed window starting at the first request. Rejections never extend the window.
const consumeWindow = `
local count = redis.call('GET', KEYS[1])
if not count then
  redis.call('SET', KEYS[1], '1', 'PX', ARGV[2])
  return {1, tonumber(ARGV[2])}
end
local remaining = redis.call('PTTL', KEYS[1])
if remaining < 0 then return redis.error_reply('Invalid quota expiry') end
if tonumber(count) >= tonumber(ARGV[1]) then return {0, remaining} end
redis.call('INCR', KEYS[1])
return {1, remaining}
`

export function createRedisQuotaStore(url: string, timeoutMs: number) {
  // No queued replay after reconnect. Bound pending work if a socket stalls.
  const client = createClient({
    url, disableOfflineQueue: true, commandsQueueMaxLength: 1024, pingInterval: 10_000,
    socket: { connectTimeout: 1000, socketTimeout: 30_000 },
  })
  let lastWarning = -Infinity
  client.on('error', () => {
    const now = performance.now()
    if (now - lastWarning >= 30_000) {
      console.warn('[gateway] Quota partagé indisponible.')
      lastWarning = now
    }
  })

  return {
    async connect() { await client.connect() },
    close() { if (client.isOpen) client.destroy() },
    async consume(key, { limit, windowMs }) {
      if (!client.isReady) throw new Error('Quota store offline')
      const controller = new AbortController()
      let timer: ReturnType<typeof setTimeout> | undefined
      const deadline = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Quota store deadline exceeded'))
          controller.abort()
        }, timeoutMs)
      })
      try {
        // The deadline also covers commands already written to the socket. Never retry an ambiguous write.
        const reply = await Promise.race([
          client.withAbortSignal(controller.signal).eval(consumeWindow, {
            keys: [key], arguments: [String(limit), String(windowMs)],
          }),
          deadline,
        ])
        if (!Array.isArray(reply) || (reply[0] !== 0 && reply[0] !== 1) ||
          typeof reply[1] !== 'number' || !Number.isInteger(reply[1]) || reply[1] < 0) {
          throw new Error('Invalid quota store response')
        }
        return { allowed: reply[0] === 1, resetAfterMs: reply[1] }
      } finally {
        clearTimeout(timer)
      }
    },
  } satisfies QuotaStore & { connect(): Promise<void>; close(): void }
}
