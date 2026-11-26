import assert from 'node:assert/strict'
import test from 'node:test'
import { processingInput } from './domain'

test('only the local CPU recognizer can be requested', () => {
  assert.ok(processingInput.safeParse({ action: 'start', provider: 'cv' }).success)
  for (const provider of ['pix2text', 'mathpix', 'ollama']) {
    assert.equal(processingInput.safeParse({ action: 'start', provider }).success, false)
  }
  assert.equal(processingInput.safeParse({ action: 'start', consent: true }).success, false)
})

test('the local scientific reader accepts one PDF or a sequence of photos', async () => {
  const { cvSourceSupported } = await import('./cv-scan')
  assert.equal(cvSourceSupported(['application/pdf']), true)
  assert.equal(cvSourceSupported(['image/png', 'image/jpeg']), true)
  assert.equal(cvSourceSupported(['application/pdf', 'image/png']), false)
  assert.equal(cvSourceSupported(['text/plain']), false)
  assert.equal(cvSourceSupported([]), false)
})
