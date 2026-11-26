import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const connection = process.env.DIGITAL_TEST_DATABASE_URL
if (!connection || !new URL(connection).pathname.startsWith('/nexora_workspace_test')) {
  throw new Error('Set DIGITAL_TEST_DATABASE_URL to a disposable nexora_workspace_test database.')
}
process.env.EXAM_DATABASE_URL = connection

const { prisma } = await import('../db')
const scan = await import('./service')
const { parseOriginals } = await import('./uploads')
const owner = randomUUID()
const anotherUser = randomUUID()
const confirmedId = randomUUID()
const discardedId = randomUUID()
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aS1sAAAAASUVORK5CYII=', 'base64')
const originals = await parseOriginals([new File([png], 'scan.png', { type: 'image/png' })])

try {
  await scan.createScan(owner, confirmedId, originals)
  await scan.createScan(owner, confirmedId, originals)
  const pending = await scan.getDocument(owner, confirmedId)
  assert.equal(pending.originals.length, 1)
  assert.equal(pending.jobs[0]?.state, 'QUEUED')
  assert.equal(pending.jobs[0]?.recognizer, 'cv')
  await assert.rejects(scan.getOriginal(anotherUser, confirmedId, 1), { status: 404 })
  await assert.rejects(scan.confirmScan(owner, confirmedId, 1), { status: 409 })

  // Seed the worker's output to exercise real database retention independently of OCR inference.
  const blocks = [{ id: randomUUID(), kind: 'EQUATION', page: 1, text: '\\frac{1}{2}' }]
  await prisma.$transaction([
    prisma.digitalVersion.create({ data: { documentId: confirmedId, number: 1, kind: 'DRAFT', blocks } }),
    prisma.digitalPage.create({ data: { documentId: confirmedId, number: 1, width: 1, height: 1, preview: png, thumbnail: png } }),
    prisma.digitalDocument.update({ where: { id: confirmedId }, data: { latest: 1 } }),
    prisma.digitalJob.update({ where: { documentId_kind: { documentId: confirmedId, kind: 'PROCESS' } }, data: { state: 'SUCCEEDED' } }),
  ])
  await assert.rejects(scan.confirmScan(anotherUser, confirmedId, 1), { status: 404 })
  assert.deepEqual(await scan.confirmScan(owner, confirmedId, 1), { number: 1 })
  assert.deepEqual(await scan.confirmScan(owner, confirmedId, 1), { number: 1 })
  assert.equal(await prisma.digitalOriginal.count({ where: { documentId: confirmedId } }), 1)
  assert.equal(await prisma.digitalPage.count({ where: { documentId: confirmedId } }), 1)
  assert.equal((await scan.getVersion(owner, confirmedId, 1)).kind, 'VALIDATED')
  assert.deepEqual((await scan.getVersion(owner, confirmedId, 1)).blocks, blocks)
  assert.equal((await scan.getOriginal(owner, confirmedId, 1)).mime, 'image/png')
  assert.equal((await scan.queueExport(owner, confirmedId, 'PDF')).target, 1)
  await assert.rejects(scan.discardScan(owner, confirmedId), { status: 409 })

  await scan.createScan(owner, discardedId, originals)
  await scan.discardScan(anotherUser, discardedId)
  assert.equal((await scan.getDocument(owner, discardedId)).originals.length, 1)
  await scan.discardScan(owner, discardedId)
  await scan.discardScan(owner, discardedId)
  assert.equal(await prisma.digitalOriginal.count({ where: { documentId: discardedId } }), 0)
  assert.equal(await prisma.digitalJob.count({ where: { documentId: discardedId } }), 0)
  console.info('Scan queueing, ownership, confirmation, original retention, PDF queueing, and cancellation verified in PostgreSQL.')
} finally {
  await prisma.digitalDocument.deleteMany({ where: { ownerId: owner } })
  await prisma.$disconnect()
}
