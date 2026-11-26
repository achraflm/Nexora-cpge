import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cropSchema, documentPatch, extractProblem, folderInput, folderPatch, matchesJob, versionInput } from './domain'
import { parseOriginals } from './uploads'
import { regionIndex } from './regions'

const id = '294fc866-51db-4fe4-bcb5-bfa5c3a665c1'

test('folder metadata trims names and rejects blank titles', () => {
  assert.deepEqual(folderInput.parse({ name: '  Maths  ' }), { name: 'Maths', description: '' })
  assert.equal(folderInput.safeParse({ name: '  ' }).success, false)
  assert.deepEqual(folderPatch.parse({ archived: true }), { archived: true })
  assert.deepEqual(documentPatch.parse({ folderId: null }), { folderId: null })
})

test('crop boundaries and duplicate block IDs are rejected', () => {
  assert.equal(cropSchema.safeParse({ x: 0.7, y: 0, w: 0.4, h: 0.4 }).success, false)
  const block = { id, page: 1, kind: 'TEXT', text: 'Par exemple' }
  assert.equal(versionInput.safeParse({ base: 1, validate: false, blocks: [block, block] }).success, false)
})

test('alternative readings are bounded and accepted only for equations', () => {
  const block = { id, page: 1, kind: 'EQUATION', text: 'x^2', alternatives: ['x^3', 'x^4'] }
  const input = { base: 1, validate: false, blocks: [block] }
  assert.deepEqual(versionInput.parse(input).blocks[0].alternatives, ['x^3', 'x^4'])
  assert.equal(versionInput.safeParse({ ...input, blocks: [{ ...block, kind: 'TEXT' }] }).success, false)
  assert.equal(versionInput.safeParse({ ...input, blocks: [{ ...block, alternatives: ['x', 'y', 'z'] }] }).success, false)
})

test('extracting a problem preserves absolute page references and stops at the next problem', () => {
  const start = { id, page: 2, kind: 'PROBLEM' as const, text: 'Problème I' }
  const question = { id: 'ed11af76-8b7f-4429-a194-3df94d4df463', page: 3, kind: 'QUESTION' as const, text: 'Q1.' }
  const next = { ...start, id: '037496c1-1afc-48c4-b47c-2875c7115412', page: 3, text: 'Problème II' }
  assert.deepEqual(extractProblem([start, question, next], id), [start, question])
  assert.throws(() => extractProblem([start, question], question.id), /problem/i)
})

test('only the running lease owner may publish, and expired leases cannot publish', () => {
  const now = new Date('2026-11-19T12:00:00Z')
  assert.deepEqual(matchesJob(id, 'token', now), { id, state: 'RUNNING', token: 'token', leasedUntil: { gt: now } })
})

test('region review and question association follow the version order and column', () => {
  const layout = { section: 1, line: 1, column: 1 as const }
  const bounds = { x: .1, y: .2, w: .3, h: .1 }
  const blocks = [
    { id: 'q', kind: 'QUESTION' as const, page: 1, layout, text: 'Question 1' },
    { id: 'math', kind: 'EQUATION' as const, page: 1, layout, bounds, text: 'x^2', confidence: .61 },
    { id: 'figure', kind: 'FIGURE' as const, page: 1, layout: { ...layout, column: 2 as const }, bounds, text: '' },
  ]
  const regions = regionIndex(blocks, false)
  assert.deepEqual(regions.map(region => region.readingOrder), [1, 2, 3])
  assert.equal(regions[1].questionId, 'q')
  assert.equal(regions[1].status, 'REVIEW')
  assert.deepEqual(regions[1].crop, { page: 1, bounds })
  assert.equal(regions[2].questionId, null)
  assert.equal(regions[2].status, 'SOURCE_CROP')
  assert.equal(regionIndex(blocks, true)[1].status, 'VALIDATED')
})

test('accepts real PDF signatures and preserves photo order while rejecting mixed or mislabeled uploads', async () => {
  const pdf = new File(['%PDF-1.5\n%%EOF\n'], 'course.pdf', { type: 'application/pdf' })
  const tinyJpeg = Buffer.from([255, 216, 255, 224, 0, 16, 255, 217])
  const photo = (name: string) => new File([tinyJpeg], name, { type: 'image/jpeg' })
  assert.equal((await parseOriginals([pdf]))[0].mime, 'application/pdf')
  assert.deepEqual((await parseOriginals([photo('z.jpg'), photo('a.jpg')])).map(file => file.name), ['z.jpg', 'a.jpg'])
  await assert.rejects(parseOriginals([pdf, photo('a.jpg')]), /one PDF/i)
  await assert.rejects(parseOriginals([new File(['text'], 'fake.pdf', { type: 'application/pdf' })]), /type/i)
})
