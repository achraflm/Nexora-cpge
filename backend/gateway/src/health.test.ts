import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { createServiceApp, errorHandler, HEADER_INTERNAL_SECRET } from '@cnc/common'
import express from 'express'
import { createHealthRouter, type HealthTarget } from './health'

const secret = 'test-internal-secret'
const headers = { [HEADER_INTERNAL_SECRET]: secret }

async function listen(t: TestContext, listener: RequestListener) {
  const server = createServer(listener).listen(0, '127.0.0.1')
  t.after(() => {
    server.closeAllConnections()
    return new Promise<void>(resolve => server.close(() => resolve()))
  })
  await once(server, 'listening')
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

async function service(t: TestContext, service: string, required: boolean, checkPostgres?: () => Promise<unknown>) {
  const app = createServiceApp({ name: service, internalSecret: secret, router: express.Router(), checkPostgres })
  return { service, required, postgres: !!checkPostgres, target: await listen(t, app) }
}

async function gateway(t: TestContext, targets: HealthTarget[]) {
  const app = express()
  app.use('/api/health', createHealthRouter(targets, secret))
  app.use(errorHandler)
  const url = `${await listen(t, app)}/api/health`
  return (suffix = '', internal = false) => fetch(`${url}${suffix}`, internal ? { headers } : {})
}

test('healthy probes share one sample and keep details private', async t => {
  let calls = 0
  const auth = await service(t, 'auth', true, async () => { calls++ })
  const qcm = await service(t, 'qcm', false)
  const request = await gateway(t, [auth, qcm])
  assert.equal((await request('/live')).status, 200)
  assert.equal(calls, 0)
  const [legacy, ready, details, forbidden] = await Promise.all([
    request(), request('/ready'), request('/details', true), request('/details'),
  ])
  assert.equal(legacy.status, 200)
  assert.equal(ready.status, 200)
  assert.equal(ready.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await ready.json(), { status: 'ready' })
  assert.equal(details.status, 200)
  assert.deepEqual(await details.json(), {
    status: 'ok', services: [
      { service: 'auth', required: true, status: 'up', dependencies: { postgres: 'up' } },
      { service: 'qcm', required: false, status: 'up', dependencies: {} },
    ],
  })
  assert.equal(forbidden.status, 403)
  assert.equal((await fetch(`${auth.target}/ready`)).status, 403)
  assert.equal(calls, 1)
})

test('a required PostgreSQL failure makes the Gateway unready while liveness stays up', async t => {
  const auth = await service(t, 'auth', true, async () => { throw new Error('private-host:5432') })
  const request = await gateway(t, [auth])
  assert.equal((await fetch(`${auth.target}/health`)).status, 200)
  assert.equal((await request('/live')).status, 200)
  const ready = await request()
  assert.equal(ready.status, 503)
  assert.deepEqual(await ready.json(), { status: 'not_ready' })
  const detail = await request('/details', true)
  assert.equal(detail.status, 503)
  assert.deepEqual(await detail.json(), {
    status: 'unavailable', services: [{ service: 'auth', required: true, status: 'down', dependencies: { postgres: 'down' } }],
  })
})

test('optional service loss and a domain database outage produce partial degradation', async t => {
  const auth = await service(t, 'auth', true, async () => {})
  const catalog = await service(t, 'catalog', false, async () => { throw new Error('database offline') })
  const target = await listen(t, req => req.socket.destroy())
  const request = await gateway(t, [auth, catalog, { service: 'contact', required: false, postgres: true, target }])
  assert.equal((await request('/ready')).status, 200)
  const detail = await request('/details', true)
  assert.equal(detail.status, 200)
  assert.deepEqual(await detail.json(), {
    status: 'degraded', services: [
      { service: 'auth', required: true, status: 'up', dependencies: { postgres: 'up' } },
      { service: 'catalog', required: false, status: 'down', dependencies: { postgres: 'down' } },
      { service: 'contact', required: false, status: 'down', dependencies: { postgres: 'unknown' } },
    ],
  })
})

test('a stalled service gives a bounded timeout and a required failure', async t => {
  const target = await listen(t, () => {})
  const request = await gateway(t, [{ service: 'auth', required: true, postgres: true, target }])
  const start = performance.now()
  const detail = await request('/details', true)
  assert.ok(performance.now() - start < 2500)
  assert.equal(detail.status, 503)
  assert.deepEqual(await detail.json(), {
    status: 'unavailable', services: [{ service: 'auth', required: true, status: 'timeout', dependencies: { postgres: 'unknown' } }],
  })
})

test('a stalled Prisma check times out without queuing more queries', async t => {
  let calls = 0
  let finish = () => {}
  const query = new Promise<void>(resolve => { finish = resolve })
  const auth = await service(t, 'auth', true, () => { calls++; return query })
  const probe = () => fetch(`${auth.target}/ready`, { headers })
  t.after(finish)
  const [first, second] = await Promise.all([probe(), probe()])
  assert.equal(first.status, 503)
  assert.equal(second.status, 503)
  assert.equal((await probe()).status, 503)
  assert.equal(calls, 1)
  finish()
  assert.equal((await probe()).status, 204)
  assert.equal(calls, 2)
})

test('readiness never probes optional targets and refreshes a cached failure', async t => {
  let callCount = 0
  let optionalCalls = 0
  let ready = false
  const auth = await service(t, 'auth', true, async () => {
    callCount++
    if (!ready) throw new Error('database offline')
  })
  const optional = await service(t, 'optional', false, async () => { optionalCalls++ })
  const clock = t.mock.method(performance, 'now', () => 1000)
  const request = await gateway(t, [auth, optional])
  assert.equal((await request('/ready')).status, 503)
  ready = true
  assert.equal((await request('/ready')).status, 503)
  assert.equal(callCount, 1)
  clock.mock.mockImplementation(() => 6001)
  assert.equal((await request('/ready')).status, 200)
  assert.equal(callCount, 2)
  assert.equal(optionalCalls, 0)
})
