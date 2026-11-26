import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, extname } from 'node:path'

// The worker can claim any queued job in its schema. Restrict this check to a disposable database.
const connection = process.env.DIGITAL_TEST_DATABASE_URL
if (!connection || !new URL(connection).pathname.startsWith('/nexora_workspace_test')) {
  throw new Error('Set DIGITAL_TEST_DATABASE_URL to a dedicated nexora_workspace_test database.')
}
process.env.EXAM_DATABASE_URL = connection

const { prisma } = await import('../db')
const workspace = await import('./service')
const { parseOriginals } = await import('./uploads')
const { claimJob, runJob } = await import('./jobs')
const { blocksSchema } = await import('./domain')
const owner = randomUUID()
const foreign = randomUUID()
const shutdown = new AbortController()

async function workOn(documentId: string) {
  const job = await claimJob()
  assert.ok(job && job.documentId === documentId, 'The disposable database should contain only this integration run.')
  await runJob(job, shutdown.signal)
}

try {
  const folder = await workspace.createFolder(owner, { name: 'Mathématiques', description: 'Test d’intégration' })
  await workspace.updateFolder(owner, folder.id, { name: 'Annales de mathématiques', description: 'Test d’intégration' })
  const document = await workspace.createDocument(owner, {
    folderId: folder.id, kind: 'CONCOURS', title: 'CCINP MP Mathématiques I 2024', description: '', subject: 'MATH', level: 'SPE',
    concoursRef: 'ccinp-mp-2024-maths-1',
  })
  await assert.rejects(workspace.getDocument(foreign, document.id), /not found/)
  const source = await readFile(new URL('../../../../../frontend/public/annales/ccinp/mp/maths/CCINP_MP_2024_Maths_1_Enonce.pdf', import.meta.url))
  const original = new File([new Uint8Array(source)], 'official.pdf', { type: 'application/pdf' })
  await workspace.saveOriginals(owner, document.id, await parseOriginals([original]))
  assert.deepEqual(Buffer.from((await workspace.getOriginal(owner, document.id, 1)).bytes), source)
  await assert.rejects(workspace.getOriginal(foreign, document.id, 1), /not found/)
  assert.deepEqual((await workspace.getDocument(owner, document.id)).jobs, [])
  // The local extraction fixture exercises storage and exports without sending pages to a vendor.
  await prisma.digitalJob.create({ data: { documentId: document.id, kind: 'PROCESS' } })
  await workspace.changeProcessing(owner, document.id, 'cancel')
  assert.equal(await claimJob(), null)
  await workspace.changeProcessing(owner, document.id, 'retry')
  await workOn(document.id)
  const detail = await workspace.getDocument(owner, document.id)
  assert.equal(detail.jobs[0].state, 'SUCCEEDED', detail.jobs[0].error ?? '')
  assert.equal(detail.pages.length, 4)
  await assert.rejects(workspace.getPage(foreign, document.id, 1, false), /not found/)
  assert.ok((await workspace.getPage(owner, document.id, 1, true)).length < (await workspace.getPage(owner, document.id, 1, false)).length)
  const draft = await workspace.getVersion(owner, document.id, 1)
  const blocks = blocksSchema.parse(draft.blocks)
  const problem = { id: randomUUID(), page: 1, kind: 'PROBLEM' as const, text: 'Problème corrigé' }
  await workspace.addVersion(owner, document.id, { base: 1, blocks: [problem, ...blocks], validate: true })
  await assert.rejects(workspace.addVersion(owner, document.id, { base: 1, blocks, validate: true }), /changed/)
  const extracted = await workspace.createProblem(owner, document.id, problem.id)
  assert.equal((await workspace.getDocument(owner, extracted.id)).sourceId, document.id)
  for (const [format, prefix] of [['PDF', '%PDF-'], ['LATEX', 'PK'], ['HTML', '<!doctype html>']] as const) {
    await workspace.queueExport(owner, document.id, format)
    await workOn(document.id)
    assert.ok(Buffer.from(await workspace.getExport(owner, document.id, format)).toString('utf8', 0, prefix.length).startsWith(prefix))
    await assert.rejects(workspace.getExport(foreign, document.id, format), /not found/)
  }
  await workspace.updateFolder(owner, folder.id, { archived: true, description: 'Test d’intégration' })
  assert.equal((await workspace.listDocuments(owner, { archived: 'true' })).length, 2)
  await assert.rejects(workspace.getFolder(foreign, folder.id), /not found/)
  await assert.rejects(workspace.deleteFolder(foreign, folder.id), /not found/)
  await workspace.deleteFolder(owner, folder.id)
  assert.equal((await workspace.getDocument(owner, document.id)).folderId, null)
  const manuscripts = [
    { path: process.env.DIGITAL_TEST_HANDWRITTEN_COURSE, kind: 'COURSE' },
    { path: process.env.DIGITAL_TEST_HANDWRITTEN_TD, kind: 'TD_SUBMISSION' },
    { path: process.env.DIGITAL_TEST_SCANNED_PDF, kind: 'OTHER' },
  ] as const
  const predictions: Record<string, { text: string; formulas: string[] }> = {}
  for (const { path, kind } of manuscripts) {
    if (!path) continue
    const mime = { '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.png': 'image/png',
      '.webp': 'image/webp', '.pdf': 'application/pdf' }[extname(path).toLowerCase()]
    assert.ok(mime, 'Use a handwritten image or PDF per test.')
    const source = await readFile(path)
    const pocket = await workspace.createFolder(owner, { name: 'Copies manuscrites', description: '' })
    const document = await workspace.createDocument(owner, { folderId: pocket.id, kind, title: 'Manuscript evaluation', description: '', subject: 'MATH' })
    await workspace.saveOriginals(owner, document.id, await parseOriginals([
      new File([new Uint8Array(source)], basename(path), { type: mime }),
    ]))
    assert.equal((await workspace.getDocument(owner, document.id)).recognitionProvider, 'cv')
    const job = await workspace.startDigitization(owner, document.id, 'cv')
    assert.equal(job?.state, 'QUEUED')
    assert.equal(job.recognizer, 'cv')
    await workOn(document.id)
    const reopened = await workspace.getDocument(owner, document.id)
    assert.equal(reopened.jobs[0]?.state, 'SUCCEEDED', reopened.jobs[0]?.error ?? '')
    assert.equal(reopened.folderId, pocket.id)
    assert.deepEqual(Buffer.from((await workspace.getOriginal(owner, document.id, 1)).bytes), source)
    const draft = await workspace.getVersion(owner, document.id, reopened.latest)
    assert.match(draft.engine ?? '', /RapidOCR ONNX Runtime/)
    if (mime === 'application/pdf') assert.match(draft.engine ?? '', /PDF\.js/)
    const recognized = blocksSchema.parse(draft.blocks)
    predictions[kind] = {
      text: recognized.filter(block => block.kind !== 'FIGURE' && block.kind !== 'EQUATION').map(block => block.text).join('\n'),
      formulas: recognized.filter(block => block.kind === 'EQUATION').map(block => block.text),
    }
    assert.ok(recognized.some(block => block.kind !== 'FIGURE' && block.kind !== 'EQUATION' && block.text.trim()))
    assert.ok(recognized.some(block => block.kind === 'EQUATION' && block.text.trim()))
    if (process.env.DIGITAL_TEST_LAYOUT_FIXTURE === path) {
      assert.ok(recognized.some(block => block.kind === 'FIGURE' && block.bounds))
      assert.ok(recognized.some(block => block.kind === 'TABLE' && block.bounds))
      assert.ok(recognized.some(block => block.layout?.column === 2))
    }
    const corrected = recognized.map((block, index) => index === 0 && block.kind !== 'EQUATION'
      ? { ...block, text: block.text + ' — relu' } : block)
    await workspace.addVersion(owner, document.id, { base: draft.number, blocks: corrected, validate: false })
    assert.deepEqual((await workspace.getVersion(owner, document.id, draft.number)).blocks, recognized)
    if (corrected.some(block => (block.confidence ?? 1) < .8)) {
      await assert.rejects(workspace.addVersion(owner, document.id, { base: draft.number + 1, blocks: corrected, validate: true }), { status: 409 })
    }
    await workspace.addVersion(owner, document.id, { base: draft.number + 1, blocks: corrected, validate: true, reviewed: true })
    assert.equal((await workspace.getDocument(owner, document.id)).validated, draft.number + 2)
    for (const [format, prefix] of [['PDF', '%PDF-'], ['LATEX', 'PK'], ['HTML', '<!doctype html>']] as const) {
      await workspace.queueExport(owner, document.id, format)
      await workOn(document.id)
      const artifact = Buffer.from(await workspace.getExport(owner, document.id, format))
      assert.ok(artifact.subarray(0, prefix.length).toString().startsWith(prefix))
      if (format === 'HTML') assert.match(artifact.toString(), /<math[\s>]/)
    }
    console.info(`Local OCR, review and all three exports verified for ${kind}.`)
  }
  const predictionsFile = process.env.DIGITAL_TEST_OCR_PREDICTIONS
  if (predictionsFile && Object.keys(predictions).length) await writeFile(predictionsFile, JSON.stringify(predictions, null, 2))
  console.info('Workspace PostgreSQL and Docker end-to-end integration passed.')
} finally {
  await prisma.digitalDocument.deleteMany({ where: { ownerId: owner, sourceId: { not: null } } })
  await prisma.digitalDocument.deleteMany({ where: { ownerId: owner } })
  await prisma.digitalFolder.deleteMany({ where: { ownerId: owner } })
  await prisma.$disconnect()
}
