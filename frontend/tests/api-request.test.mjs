import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasTrustedOrigin, mediaType, readRequestBody } from '../lib/api-request.ts'

test('write requests require the configured origin and reject cross-site metadata', () => {
  const url = 'https://nexora.example'
  assert.equal(hasTrustedOrigin(new Request(url, { headers: { Origin: url } }), url), true)
  assert.equal(hasTrustedOrigin(new Request(url), url), false)
  assert.equal(hasTrustedOrigin(new Request(url, { headers: { Origin: url, 'Sec-Fetch-Site': 'cross-site' } }), url), false)
})

test('media types are exact and parameters are ignored', () => {
  const request = contentType => new Request('https://nexora.example', { headers: { 'Content-Type': contentType } })
  assert.equal(mediaType(request('Application/JSON; charset=utf-8')), 'application/json')
  assert.notEqual(mediaType(request('application/jsonp')), 'application/json')
})

test('byte limits apply to the actual stream, including invalid length declarations', async () => {
  const request = body => new Request('https://nexora.example', { method: 'POST', body, headers: { 'Content-Length': '1' } })
  const result = await readRequestBody(request('é'), 2)
  assert.equal(result.ok && new TextDecoder().decode(result.body), 'é')
  assert.deepEqual(await readRequestBody(request('éa'), 2), { ok: false, reason: 'too-large' })
  assert.deepEqual(await readRequestBody(new Request('https://nexora.example'), 2), { ok: false, reason: 'missing' })
  const broken = new ReadableStream({ start(controller) { controller.error(new Error('read failed')) } })
  const brokenRequest = new Request('https://nexora.example', { method: 'POST', body: broken, duplex: 'half' })
  assert.deepEqual(await readRequestBody(brokenRequest, 2), { ok: false, reason: 'unreadable' })
})
