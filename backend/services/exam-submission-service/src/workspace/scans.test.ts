import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { prisma } from '../db'
import { cvScanConfig } from './cv-scan'
import { confirmScan, discardScan, rerunScan } from './service'

const owner = randomUUID()
const scan = randomUUID()
const equation = { id: randomUUID(), page: 1, kind: 'EQUATION', text: 'x^2', confidence: .95 }
const figure = { id: randomUUID(), page: 1, kind: 'FIGURE', text: '', bounds: { x: 0, y: 0, w: .4, h: .4 } }

function transaction(t: TestContext, state: { ephemeralSource: boolean; latest: number; validated: number | null } | null, formula = equation, warnings: string[] = []) {
  const updateVersion = t.mock.fn()
  const deleteOriginal = t.mock.fn()
  const deletePages = t.mock.fn()
  const deleteJob = t.mock.fn()
  const updateDocument = t.mock.fn()
  const deleteDocument = t.mock.fn()
  const upsertWork = t.mock.fn()
  const recordEvent = t.mock.fn()
  const findDocument = t.mock.fn(async (_query: unknown) => state)
  const tx = {
    $executeRaw: async () => 1,
    digitalDocument: { findUnique: findDocument, update: updateDocument, delete: deleteDocument },
    digitalVersion: { findUnique: async () => ({ kind: 'DRAFT', blocks: [formula, figure], warnings }), update: updateVersion },
    digitalOriginal: { deleteMany: deleteOriginal },
    digitalPage: { deleteMany: deletePages },
    digitalJob: { deleteMany: deleteJob, count: async () => 0 },
    studyWork: { upsert: upsertWork },
    studentActivityEvent: { createMany: recordEvent },
  }
  Object.defineProperty(prisma, '$transaction', {
    configurable: true, value: async (fn: (client: typeof tx) => unknown) => fn(tx),
  })
  t.after(() => { Reflect.deleteProperty(prisma, '$transaction') })
  return { updateVersion, deleteOriginal, deletePages, deleteJob, updateDocument, deleteDocument, findDocument, upsertWork, recordEvent }
}

test('confirmation preserves the coordinates, figure and original of the selected draft', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: null })
  await assert.rejects(confirmScan(owner, scan, 2), { status: 409 })
  assert.equal(tx.deleteOriginal.mock.callCount(), 0)
  assert.deepEqual(await confirmScan(owner, scan, 1), { number: 1 })
  assert.deepEqual(tx.findDocument.mock.calls[0].arguments[0], { where: { ownerId_id: { ownerId: owner, id: scan } } })
  assert.deepEqual(tx.updateVersion.mock.calls[0].arguments, [{
    where: { documentId_number: { documentId: scan, number: 1 } },
    data: { kind: 'VALIDATED', blocks: [equation, figure], warnings: [] },
  }])
  assert.equal(tx.deleteOriginal.mock.callCount(), 0)
  assert.equal(tx.deletePages.mock.callCount(), 0)
  assert.equal(tx.deleteJob.mock.callCount(), 1)
  assert.deepEqual(tx.updateDocument.mock.calls[0].arguments, [{ where: { id: scan }, data: { validated: 1 } }])
})

test('an invalid equation leaves the draft and its image available for review', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: null }, { ...equation, text: '\\frac{x' })
  await assert.rejects(confirmScan(owner, scan, 1), { status: 400 })
  assert.equal(tx.updateVersion.mock.callCount(), 0)
  assert.equal(tx.deleteOriginal.mock.callCount(), 0)
})

test('a flagged formula requires explicit review before validation', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: null }, { ...equation, confidence: .79 })
  await assert.rejects(confirmScan(owner, scan, 1), { status: 409 })
  assert.equal(tx.updateVersion.mock.callCount(), 0)
  assert.deepEqual(await confirmScan(owner, scan, 1, undefined, true), { number: 1 })
})

test('processor warnings require review even when every detected block has a high score', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: null }, equation, ['Formules non détectées.'])
  await assert.rejects(confirmScan(owner, scan, 1), { status: 409 })
  assert.equal(tx.updateVersion.mock.callCount(), 0)
})

test('rescanning is limited to the current unconfirmed automatic draft', async t => {
  const upsert = t.mock.fn()
  const document = { ephemeralSource: true, latest: 2, validated: null, sourceBytes: 250 }
  let kind = 'DRAFT'
  const tx = {
    $executeRaw: async () => 1,
    digitalDocument: { findUnique: async () => document },
    digitalVersion: { findUnique: async () => ({ kind }) },
    digitalJob: { findUnique: async () => null, count: async () => 0, upsert },
  }
  Object.defineProperty(prisma, '$transaction', {
    configurable: true, value: async (fn: (client: typeof tx) => unknown) => fn(tx),
  })
  t.after(() => { Reflect.deleteProperty(prisma, '$transaction') })
  const models = mkdtempSync(join(tmpdir(), 'scan-models-'))
  t.after(() => rmSync(models, { recursive: true, force: true }))
  for (const file of ['latin_PP-OCRv3_rec_mobile.onnx', 'encoder.onnx', 'decoder.onnx', 'image_resizer.onnx', 'tokenizer.json']) {
    writeFileSync(join(models, file), '')
  }
  for (const [key, value] of Object.entries({ DOCUMENT_CV_PYTHON: process.execPath, DOCUMENT_CV_MODELS_DIR: models })) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  await assert.rejects(rerunScan(owner, scan, 1), { status: 409 })
  kind = 'CORRECTED'
  await assert.rejects(rerunScan(owner, scan, 2), { status: 409 })
  assert.equal(upsert.mock.callCount(), 0)
  kind = 'DRAFT'
  await rerunScan(owner, scan, 2)
  assert.equal(upsert.mock.callCount(), 1)
})

test('confirming twice is safe and cancellation cannot remove a confirmed transcription', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: 1 })
  assert.deepEqual(await confirmScan(owner, scan, 1), { number: 1 })
  await assert.rejects(discardScan(owner, scan), { status: 409 })
  assert.equal(tx.deleteOriginal.mock.callCount(), 0)
  assert.equal(tx.deleteDocument.mock.callCount(), 0)
})

test('cancellation only deletes the unconfirmed scan owned by the user', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 0, validated: null })
  await discardScan(owner, scan)
  assert.deepEqual(tx.deleteDocument.mock.calls[0].arguments, [{ where: { ownerId_id: { ownerId: owner, id: scan } } }])
})

test('academic confirmation creates or reuses the owner’s named folder with the published correction', async t => {
  const tx = transaction(t, { ephemeralSource: true, latest: 1, validated: null })
  const correction = { links: [{ label: 'Corrigé PDF', url: '/published/corrige.pdf' }] }
  const work = { kind: 'td' as const, resourceId: 'chapter/logic', title: 'TD — Éléments de logique', correction }
  await confirmScan(owner, scan, 1, work)
  assert.equal(tx.recordEvent.mock.callCount(), 1)
  const key = { userId: owner, kind: work.kind, resourceId: work.resourceId }
  assert.deepEqual(tx.upsertWork.mock.calls[0].arguments, [{
    where: { userId_kind_resourceId: key }, create: { ...key, title: work.title, latex: '', correction },
    update: { title: work.title, correction },
  }])
  assert.deepEqual(tx.updateDocument.mock.calls[0].arguments, [{ where: { id: scan }, data: {
    validated: 1, studyWorkKind: work.kind, studyWorkResourceId: work.resourceId,
  } }])
})

test('cvScanConfig accepts Nexora Next Vision model layout with MFR 1.5 and FormulaNet', t => {
  const models = mkdtempSync(join(tmpdir(), 'nexora-next-vision-'))
  t.after(() => rmSync(models, { recursive: true, force: true }))
  writeFileSync(join(models, 'latin_PP-OCRv5_rec_mobile.onnx'), '')
  mkdirSync(join(models, 'mfr-1.5'), { recursive: true })
  for (const file of ['encoder_model.onnx', 'decoder_model.onnx', 'tokenizer.json']) {
    writeFileSync(join(models, 'mfr-1.5', file), '')
  }
  for (const [key, value] of Object.entries({
    DOCUMENT_CV_URL: '',
    DOCUMENT_CV_PYTHON: process.execPath,
    DOCUMENT_CV_MODELS_DIR: models,
    DOCUMENT_CV_FORMULA_MODELS: 'ensemble',
    DOCUMENT_CV_DEVICE: 'cpu',
  })) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const config = cvScanConfig()
  assert.ok(config)
  assert.equal(config.mode, 'local')
  assert.equal(config.formulaModels, 'ensemble')
  assert.equal(config.device, 'cpu')
})

test('cvScanConfig accepts persistent HTTP OCR microservice via DOCUMENT_CV_URL', t => {
  const original = process.env.DOCUMENT_CV_URL
  process.env.DOCUMENT_CV_URL = 'http://127.0.0.1:4008'
  t.after(() => {
    if (original === undefined) delete process.env.DOCUMENT_CV_URL
    else process.env.DOCUMENT_CV_URL = original
  })
  const config = cvScanConfig()
  assert.ok(config)
  assert.equal(config.mode, 'http')
  assert.equal(config.url, 'http://127.0.0.1:4008')
})
