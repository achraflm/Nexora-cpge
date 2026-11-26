import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { request, type RequestOptions } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createServiceApp, requireUser } from '@cnc/common'
import { Router } from 'express'
import { studyWorkRouter } from './study-work.routes'

function call(socketPath: string, path: string, options: RequestOptions = {}, body?: string) {
  return new Promise<{ status: number | undefined; cache: string | undefined; body: string }>((resolve, reject) => {
    const outgoing = request({ socketPath, path, ...options }, response => {
      let data = ''
      response.setEncoding('utf8')
      response.on('data', chunk => { data += chunk })
      response.on('error', reject)
      response.on('end', () => resolve({ status: response.statusCode, cache: response.headers['cache-control'], body: data }))
    })
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}

test('HTTP boundaries protect copies and reject invalid deposits before persistence', async t => {
  const router = Router()
  router.use('/exams/study-work', studyWorkRouter)
  router.get('/admin-probe', requireUser('ADMIN'), (_req, res) => res.sendStatus(204))
  const internalSecret = 'test-internal-secret'
  const app = createServiceApp({ name: 'study-work-test', internalSecret, router })
  const socketName = `nexora-http-${randomUUID()}`
  const socketPath = process.platform === 'win32' ? `\\\\.\\pipe\\${socketName}` : join(tmpdir(), socketName)
  const server = app.listen(socketPath)
  t.after(() => { server.close() })
  await once(server, 'listening')

  const endpoint = '/exams/study-work'
  const studentHeaders = {
    'x-internal-secret': internalSecret,
    'x-user-id': '34c1d713-faa9-4bed-91a8-2a77bab85b02',
    'x-user-role': 'STUDENT',
  }
  const direct = await call(socketPath, endpoint)
  assert.equal(direct.status, 403)
  const missingSession = await call(socketPath, endpoint, { headers: { 'x-internal-secret': internalSecret } })
  assert.equal(missingSession.status, 401)
  const forbiddenAdmin = await call(socketPath, '/admin-probe', { headers: studentHeaders })
  assert.equal(forbiddenAdmin.status, 403)

  const depositPath = endpoint + '?kind=td&resourceId=example'
  const invalidCopy = await call(socketPath, depositPath, {
    method: 'PUT',
    headers: { ...studentHeaders, 'Content-Type': 'application/json' },
  }, JSON.stringify({ latex: ' ' }))
  assert.equal(invalidCopy.status, 400)
  assert.equal(invalidCopy.cache, 'private, no-store')
  assert.deepEqual(JSON.parse(invalidCopy.body), { error: 'ERROR', message: 'Copie manquante.' })

  const compressed = await call(socketPath, depositPath, {
    method: 'PUT',
    headers: { ...studentHeaders, 'Content-Type': 'multipart/form-data; boundary=test', 'Content-Encoding': 'gzip' },
  }, '--test--\r\n')
  assert.equal(compressed.status, 415)
  assert.equal(JSON.parse(compressed.body).error, 'UNSUPPORTED_BODY_ENCODING')
})
