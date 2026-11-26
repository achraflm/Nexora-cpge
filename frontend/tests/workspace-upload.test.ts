import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectUpload } from '../lib/workspace-upload'

const MiB = 1024 * 1024
const photo = { name: 'page.jpg', size: MiB, type: 'image/jpeg' }
const pdf = { name: 'cours.PDF', size: 16 * MiB, type: 'application/octet-stream' }

test('accepts a PDF at the limit or ordered photos with missing MIME metadata', () => {
  assert.equal(inspectUpload([pdf]).error, '')
  const selection = inspectUpload([photo, { name: 'page-2.PNG', size: 2 * MiB, type: '' }])
  assert.deepEqual(selection, { bytes: 3 * MiB, error: '' })
})

test('detects invalid batches before upload and allows recovery after removing a file', () => {
  assert.match(inspectUpload([photo, pdf]).error, /déposé seul/)
  assert.match(inspectUpload(Array(13).fill(photo)).error, /12 photos/)
  assert.match(inspectUpload([photo, { ...photo, size: 0 }]).error, /vide/)
  assert.match(inspectUpload([{ ...photo, type: 'image/heic' }]).error, /Format/)
  assert.match(inspectUpload([{ ...pdf, size: 16 * MiB + 1 }]).error, /16 Mio/)
  assert.match(inspectUpload([{ ...photo, size: 13 * MiB }, { ...photo, size: 12 * MiB }]).error, /24 Mio/)
  assert.equal(inspectUpload([photo]).error, '')
})
