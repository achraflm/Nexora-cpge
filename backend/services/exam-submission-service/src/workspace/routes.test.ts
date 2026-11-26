import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createServiceApp } from '@cnc/common'
import { Router } from 'express'
import { prisma } from '../db'
import { workspaceRouter } from './routes'

const id = '6df8d141-8af1-4b42-82d2-0399f37234c3'
const student = '58a72b6e-8f55-4a5f-ae8b-1dab34312dee'
const anotherStudent = '6f18f346-b966-44bf-b68b-9086a7177333'
const internalSecret = 'test-digital-workspace'

test('workspace routes require the gateway, student role and ownership before returning private content', async t => {
  const lookup = t.mock.fn(async (args: { where: { document: { ownerId: string } } }) =>
    args.where.document.ownerId === student ? { number: 1, blocks: [] } : null)
  const model = prisma.digitalVersion
  Object.defineProperty(model, 'findFirst', { configurable: true, value: lookup })
  t.after(() => { Reflect.deleteProperty(model, 'findFirst') })
  const router = Router().use('/exams/workspace', workspaceRouter)
  const name = 'workspace-test-' + randomUUID()
  const socketPath = process.platform === 'win32' ? `\\\\.\\pipe\\${name}` : join(tmpdir(), name)
  const server = createServiceApp({ router, internalSecret, name }).listen(socketPath)
  t.after(() => { server.close() })
  await once(server, 'listening')
  function call(endpoint: string, headers: Record<string, string> = {}, method = 'GET', body?: string) {
    return new Promise<{ status: number | undefined; cache?: string }>((resolve, reject) => {
      const out = request({ socketPath, path: '/exams/workspace' + endpoint, headers, method }, res => {
        res.resume()
        res.on('end', () => resolve({ status: res.statusCode, cache: res.headers['cache-control'] }))
        res.on('error', reject)
      })
      out.on('error', reject)
      out.end(body)
    })
  }
  const studentHeaders = { 'x-internal-secret': internalSecret, 'x-user-id': student, 'x-user-role': 'STUDENT' }
  const resource = `/documents/${id}/versions/1`
  assert.equal((await call(resource)).status, 403)
  assert.equal((await call(resource, { 'x-internal-secret': internalSecret })).status, 401)
  assert.equal((await call(resource, { ...studentHeaders, 'x-user-role': 'ADMIN' })).status, 403)
  assert.equal((await call(resource, { ...studentHeaders, 'x-user-id': anotherStudent })).status, 404)
  assert.equal((await call('/recognition', { 'x-internal-secret': internalSecret })).status, 401)
  assert.deepEqual(await call('/recognition', studentHeaders), { status: 200, cache: 'private, no-store' })
  assert.deepEqual(await call(resource, studentHeaders), { status: 200, cache: 'private, no-store' })
  assert.equal(lookup.mock.callCount(), 2)
  assert.equal((await call('/folders', { ...studentHeaders, 'content-type': 'application/json' }, 'POST', '{"name":" "}')).status, 400)
  assert.equal((await call(`/documents/${id}/source`, { ...studentHeaders, 'content-type': 'application/json' }, 'PUT', '{}')).status, 415)
})
