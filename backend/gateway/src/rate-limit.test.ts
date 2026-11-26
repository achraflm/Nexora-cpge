import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import { createConnection, createServer as createTcpServer, type AddressInfo, type Socket } from 'node:net'
import { test, type TestContext } from 'node:test'
import jwt from 'jsonwebtoken'
import { createGatewayApp } from './app'
import { readRateLimitConfig } from './rate-limit'
import { createRedisQuotaStore, type QuotaStore } from './redis-quota-store'

const accessSecret = 'test-jwt-secret'
const internalSecret = 'test-internal-secret'

function bearer(user: string) {
  return 'Bearer ' + jwt.sign({ role: 'STUDENT' }, accessSecret, {
    subject: user, issuer: 'nexora-auth', audience: 'nexora-api',
  })
}

async function listen(t: TestContext, listener: RequestListener) {
  const server = createServer(listener).listen(0, '127.0.0.1')
  const close = () => {
    if (!server.listening) return Promise.resolve()
    server.closeAllConnections()
    return new Promise<void>(resolve => server.close(() => resolve()))
  }
  t.after(close)
  await once(server, 'listening')
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close }
}

async function upstream(t: TestContext) {
  let authChecks = 0
  let proxied = 0
  const server = await listen(t, async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks).toString()
    if (req.url === '/internal/access') {
      authChecks++
      res.writeHead(JSON.parse(body).userId === 'revoked' ? 401 : 204).end()
      return
    }
    proxied++
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ actor: req.headers['x-user-id'], body }))
  })
  return { ...server, authChecks: () => authChecks, proxied: () => proxied }
}

async function gateway(t: TestContext, target: string, store: QuotaStore, overrides: Record<string, string> = {}) {
  const rateLimits = readRateLimitConfig({
    RATE_LIMIT_NAMESPACE: 'test', RATE_LIMIT_ANONYMOUS_MAX: '2', RATE_LIMIT_CREDENTIALS_MAX: '1',
    RATE_LIMIT_GENERAL_MAX: '2', RATE_LIMIT_PASSWORD_MAX: '1', RATE_LIMIT_UPLOAD_MAX: '1', RATE_LIMIT_EXPENSIVE_MAX: '1', ...overrides,
  })
  return listen(t, createGatewayApp({
    store, rateLimits, accessSecret, internalSecret, corsOrigins: [], authUrl: target, healthTargets: [],
    serviceRoutes: ['/api/auth', '/api/catalog', '/api/exams', '/api/users'].map(prefix => ({ prefix, target, service: 'test' })),
  }))
}

function memoryStore() {
  const counters = new Map<string, number>()
  const store: QuotaStore = {
    async consume(key, policy) {
      const total = (counters.get(key) ?? 0) + 1
      counters.set(key, total)
      return { allowed: total <= policy.limit, resetAfterMs: policy.windowMs }
    },
  }
  return { store, counters }
}

test('unverified traffic uses IP quotas and ignores untrusted forwarded addresses', async t => {
  const target = await upstream(t)
  const { store } = memoryStore()
  const app = await gateway(t, target.url, store)
  const browse = (ip: string, authorization?: string) => fetch(app.url + '/api/catalog/chapters', { headers: {
    'X-Forwarded-For': ip, 'X-User-Id': 'spoofed', ...(authorization ? { Authorization: authorization } : {}),
  } })
  assert.equal((await browse('192.0.2.10')).status, 401)
  assert.equal((await browse('192.0.2.11', 'Bearer invalid')).status, 401)
  const denied = await browse('192.0.2.12')
  assert.equal(denied.status, 429)
  assert.ok(Number(denied.headers.get('retry-after')) >= 1)
  assert.equal(denied.headers.get('ratelimit'), null)
  assert.deepEqual(await denied.json(), { error: 'RATE_LIMITED', message: 'Trop de requêtes. Réessayez plus tard.' })
  assert.equal((await fetch(app.url + '/api/auth/login', { method: 'POST' })).status, 200)
  assert.equal((await fetch(app.url + '/api/auth/register/', { method: 'POST' })).status, 429)
  assert.equal((await fetch(app.url + '/api/auth/session', { method: 'POST' })).status, 200)
  assert.equal(target.authChecks(), 0)
})

test('verified user identity and operation categories have independent budgets', async t => {
  const target = await upstream(t)
  const { store, counters } = memoryStore()
  const app = await gateway(t, target.url, store)
  const request = (user: string, path: string, options: RequestInit = {}) => fetch(app.url + path, {
    ...options, headers: { Authorization: bearer(user), 'X-User-Id': 'forged' },
  })
  const general = '/api/catalog/chapters'
  assert.equal((await request('revoked', general)).status, 401)
  assert.equal([...counters.keys()].some(key => key.includes(':general:')), false)
  assert.deepEqual(await (await request('student-a', general)).json(), { actor: 'student-a', body: '' })
  assert.equal((await request('student-a', general)).status, 200)
  assert.equal((await request('student-a', general)).status, 429)
  assert.equal((await request('student-b', general)).status, 200)
  const upload = '/api/exams/workspace/documents/a/source?name=sample'
  assert.deepEqual(await (await request('student-a', upload, { method: 'PUT', body: 'original bytes' })).json(), {
    actor: 'student-a', body: 'original bytes',
  })
  assert.equal((await request('student-a', upload, { method: 'PUT' })).status, 429)
  const expensive = '/api/exams/workspace/documents/a/exports/'
  assert.equal((await request('student-a', expensive, { method: 'POST' })).status, 200)
  assert.equal((await request('student-a', expensive, { method: 'POST' })).status, 429)
  const password = '/api/users/me/password'
  assert.equal((await request('student-a', password, { method: 'PATCH' })).status, 200)
  assert.equal((await request('student-a', password, { method: 'PATCH' })).status, 429)
  assert.ok([...counters.keys()].every(key => !key.includes('student-a') && !key.includes('127.0.0.1') && !key.includes('forged')))
})

test('trusted proxies are explicit and apply IP quotas to distinct clients', async t => {
  const target = await upstream(t)
  const { store } = memoryStore()
  const app = await gateway(t, target.url, store, { GATEWAY_TRUSTED_PROXIES: '127.0.0.1/32' })
  const login = (ip: string) => fetch(app.url + '/api/auth/login', { method: 'POST', headers: { 'X-Forwarded-For': ip } })
  assert.equal((await login('192.0.2.10')).status, 200)
  assert.equal((await login('192.0.2.10')).status, 429)
  assert.equal((await login('192.0.2.11')).status, 200)
  assert.throws(() => readRateLimitConfig({ GATEWAY_TRUSTED_PROXIES: 'true' }), /GATEWAY_TRUSTED_PROXIES/)
})

test('store failure fails closed and keeps liveness separate from readiness', async t => {
  const target = await upstream(t)
  const store: QuotaStore = { async consume() { throw new Error('private connection string') } }
  const app = await gateway(t, target.url, store)
  const response = await fetch(app.url + '/api/catalog/chapters', { headers: { Authorization: bearer('user') } })
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('retry-after'), '1')
  assert.deepEqual(await response.json(), { error: 'RATE_LIMIT_UNAVAILABLE', message: 'Service momentanément indisponible.' })
  assert.equal(target.authChecks(), 0)
  assert.equal(target.proxied(), 0)
  assert.equal((await fetch(app.url + '/api/health/live')).status, 200)
  assert.equal((await fetch(app.url + '/api/health/ready')).status, 503)
  assert.equal((await fetch(app.url + '/api/health/details')).status, 403)
  const detail = await fetch(app.url + '/api/health/details', { headers: { 'x-internal-secret': internalSecret } })
  assert.equal(detail.status, 503)
  assert.deepEqual(await detail.json(), { status: 'unavailable', services: [], dependencies: { redis: 'down' } })
})

const redisUrl = process.env.RATE_LIMIT_TEST_REDIS_URL
test('Redis combines concurrent Gateway calls and retains quota across a restart', { skip: !redisUrl }, async t => {
  const url = new URL(redisUrl!)
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Use a disposable loopback Redis instance')
  const target = await upstream(t)
  const config = { RATE_LIMIT_NAMESPACE: randomUUID(), RATE_LIMIT_GENERAL_MAX: '8', RATE_LIMIT_GENERAL_WINDOW_MS: '3000' }
  async function instance() {
    const store = createRedisQuotaStore(url.href, 400)
    t.after(() => store.close())
    await store.connect()
    const app = await gateway(t, target.url, store, config)
    return { ...app, store }
  }
  const [first, second] = await Promise.all([instance(), instance()])
  assert.equal((await fetch(first.url + '/api/health/ready')).status, 200)
  const request = (app: typeof first) => fetch(app.url + '/api/catalog/chapters', { headers: { Authorization: bearer('shared-user') } })
  const results = await Promise.all(Array.from({ length: 20 }, (_, index) => request(index % 2 ? first : second)))
  assert.equal(results.filter(result => result.status === 200).length, 8)
  assert.equal(results.filter(result => result.status === 429).length, 12)
  assert.equal(target.proxied(), 8)
  await first.close()
  first.store.close()
  const restarted = await instance()
  const denied = await request(restarted)
  assert.equal(denied.status, 429)
  assert.ok(Number(denied.headers.get('retry-after')) >= 1)
  await new Promise(resolve => setTimeout(resolve, 3100))
  assert.equal((await request(second)).status, 200)
  restarted.store.close()
  assert.equal((await request(restarted)).status, 503)
  assert.equal((await fetch(restarted.url + '/api/health/live')).status, 200)
})

test('a Redis reply timeout is bounded even after the quota command was sent', { skip: !redisUrl }, async t => {
  const url = new URL(redisUrl!)
  assert.ok(url.protocol === 'redis:' && ['127.0.0.1', 'localhost'].includes(url.hostname), 'Use a disposable loopback Redis instance')
  const sockets = new Set<Socket>()
  let dropReplies = false
  const relay = createTcpServer(client => {
    const remote = createConnection({ host: url.hostname, port: Number(url.port || 6379) })
    sockets.add(client).add(remote)
    client.on('error', () => remote.destroy())
    remote.on('error', () => client.destroy())
    client.on('close', () => { sockets.delete(client); remote.destroy() })
    remote.on('close', () => { sockets.delete(remote); client.destroy() })
    client.pipe(remote)
    remote.on('data', bytes => { if (!dropReplies) client.write(bytes) })
  }).listen(0, '127.0.0.1')
  await once(relay, 'listening')
  t.after(() => {
    for (const socket of sockets) socket.destroy()
    return new Promise<void>(resolve => relay.close(() => resolve()))
  })
  const relayUrl = new URL(url.href)
  relayUrl.host = `127.0.0.1:${(relay.address() as AddressInfo).port}`
  const store = createRedisQuotaStore(relayUrl.href, 100)
  t.after(() => store.close())
  await store.connect()
  const target = await upstream(t)
  const config = { RATE_LIMIT_NAMESPACE: randomUUID() }
  const app = await gateway(t, target.url, store, config)
  dropReplies = true
  const login = (instance: typeof app) => fetch(instance.url + '/api/auth/login', { method: 'POST', signal: AbortSignal.timeout(1500) })
  assert.equal((await login(app)).status, 503)
  assert.equal(target.proxied(), 0)
  dropReplies = false
  for (const socket of sockets) socket.destroy()
  // A reconnect may still be in progress. Redis retains the ambiguous admission.
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await login(app)
    if (response.status === 429) return
    assert.equal(response.status, 503)
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.fail('The Gateway did not recover its Redis connection.')
})
