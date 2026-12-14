import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { HEADER_USER_ID } from '@cnc/common'
import type { Request, RequestHandler, Response } from 'express'
import { ipKeyGenerator } from 'express-rate-limit'
import { getSignedAccessToken } from './authenticate'
import { isPublicRoute } from './routes'
import type { QuotaPolicy, QuotaStore } from './redis-quota-store'

const defaults = {
  credentials: { limit: 20, windowMs: 900_000 },
  session: { limit: 3000, windowMs: 60_000 },
  anonymous: { limit: 120, windowMs: 60_000 },
  ingress: { limit: 3000, windowMs: 60_000 },
  general: { limit: 600, windowMs: 900_000 },
  password: { limit: 20, windowMs: 900_000 },
  upload: { limit: 30, windowMs: 60_000 },
  expensive: { limit: 20, windowMs: 60_000 },
} satisfies Record<string, QuotaPolicy>

type PolicyName = keyof typeof defaults
type Environment = Record<string, string | undefined>

function positiveInt(name: string, value: string | undefined, fallback: number, max: number) {
  if (value === undefined) return fallback
  const n = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < 1 || n > max) {
    throw new Error(`${name} doit être un entier entre 1 et ${max}.`)
  }
  return n
}

function trustedProxyNetworks(value = '') {
  return value.split(',').map(network => network.trim()).filter(Boolean).map(network => {
    const [address, bits, extra] = network.split('/')
    const version = isIP(address)
    if (!version || extra !== undefined || (bits !== undefined && (!/^\d+$/.test(bits) || Number(bits) < 1 || Number(bits) > (version === 4 ? 32 : 128)))) {
      throw new Error('GATEWAY_TRUSTED_PROXIES doit contenir des adresses ou réseaux IP explicites.')
    }
    return network
  })
}

export function readRateLimitConfig(env: Environment = process.env) {
  const namespace = env.RATE_LIMIT_NAMESPACE ?? 'nexora'
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(namespace)) throw new Error('RATE_LIMIT_NAMESPACE invalide.')
  const policies = Object.fromEntries(Object.entries(defaults).map(([name, policy]) => {
    const base = `RATE_LIMIT_${name.toUpperCase()}`
    return [name, {
      limit: positiveInt(`${base}_MAX`, env[`${base}_MAX`], policy.limit, 1_000_000),
      windowMs: positiveInt(`${base}_WINDOW_MS`, env[`${base}_WINDOW_MS`], policy.windowMs, 86_400_000),
    }]
  })) as Record<PolicyName, QuotaPolicy>
  return {
    namespace, policies, trustedProxies: trustedProxyNetworks(env.GATEWAY_TRUSTED_PROXIES),
    timeoutMs: positiveInt('RATE_LIMIT_REDIS_TIMEOUT_MS', env.RATE_LIMIT_REDIS_TIMEOUT_MS, 250, 5000),
  }
}

export type RateLimitConfig = ReturnType<typeof readRateLimitConfig>

function normalizedPath(req: Request) {
  return req.path.toLowerCase().replace(/\/+$/, '') || '/'
}

function ingressPolicy(req: Request, res: Response): PolicyName {
  const path = normalizedPath(req)
  if (isPublicRoute(req.method, path)) {
    return path === '/api/auth/login' || path === '/api/auth/register' ? 'credentials' : 'session'
  }
  return getSignedAccessToken(res) ? 'ingress' : 'anonymous'
}

function actorPolicy({ method }: Request, path: string): PolicyName {
  if (method === 'PATCH' && path === '/api/users/me/password') return 'password'
  if ((method === 'PUT' && (
    path === '/api/exams/study-work' || /^\/api\/exams\/workspace\/documents\/[^/]+\/(scan|source)$/.test(path) ||
    /^\/api\/catalog\/educational-resources\/[^/]+\/file$/.test(path)
  )) || (method === 'POST' && (
    path === '/api/catalog/chapter-materials' || /^\/api\/catalog\/educational-resources(?:\/inspect)?$/.test(path)
  )) || (method === 'PATCH' && /^\/api\/catalog\/chapter-materials\/[^/]+$/.test(path))) return 'upload'

  if ((method === 'POST' && (
    path === '/api/exams/workspace/recognition/photo' || path === '/api/exams/workspace/documents/pochette-pdf' ||
    /^\/api\/exams\/workspace\/documents\/[^/]+\/(scan|processing|problems|exports)$/.test(path) ||
    /^\/api\/catalog\/educational-resources\/[^/]+\/retry$/.test(path)
  )) || ((method === 'GET' || method === 'HEAD') && path === '/api/catalog/classical-problems')) return 'expensive'
  return 'general'
}

export function createRateLimits(config: RateLimitConfig, store: QuotaStore, secret: string) {
  const prefix = `rl:v1:${config.namespace}`

  function limit(actor: (req: Request, res: Response) => { id: string; policy: PolicyName } | undefined): RequestHandler {
    return async (req, res, next) => {
      const subject = actor(req, res)
      if (!subject) return next()
      const fingerprint = createHmac('sha256', secret).update(subject.id).digest('hex')
      let decision
      try {
        decision = await store.consume(`${prefix}:${subject.policy}:${fingerprint}`, config.policies[subject.policy])
      } catch {
        res.set({ 'Cache-Control': 'no-store', 'Retry-After': '1' })
          .status(503).json({ error: 'RATE_LIMIT_UNAVAILABLE', message: 'Service momentanément indisponible.' })
        return
      }
      if (decision.allowed) return next()
      res.set({ 'Cache-Control': 'no-store', 'Retry-After': String(Math.max(1, Math.ceil(decision.resetAfterMs / 1000))) })
        .status(429).json({ error: 'RATE_LIMITED', message: 'Trop de requêtes. Réessayez plus tard.' })
    }
  }

  return {
    beforeAuthentication: limit((req, res) => {
      // Never derive an actor from an invalid forwarded address.
      const address = req.ip && isIP(req.ip) ? req.ip : req.socket.remoteAddress
      return { id: `ip:${ipKeyGenerator(address ?? 'unknown')}`, policy: ingressPolicy(req, res) }
    }),
    afterAuthentication: limit(req => {
      const user = req.header(HEADER_USER_ID)
      const path = normalizedPath(req)
      if (!user || isPublicRoute(req.method, path)) return
      return { id: `user:${user}`, policy: actorPolicy(req, path) }
    }),
    async checkStore() {
      await store.consume(`${prefix}:health`, { limit: 1_000_000, windowMs: 1000 })
    },
  }
}
