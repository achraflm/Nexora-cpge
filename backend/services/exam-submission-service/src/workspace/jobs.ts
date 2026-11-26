import { randomUUID } from 'node:crypto'
import { HttpError } from '@cnc/common'
import { prisma } from '../db'
import type { DigitalJob } from '../generated/prisma'
import { blocksSchema, matchesJob } from './domain'
import { checkExport, ProcessorError, readProcessOutput, runProcessor } from './processor'
import { checkAssetQuota, lockOwner } from './service'
import { cvScanConfig, recognizeCvDocument } from './cv-scan'

const leaseDuration = 125_000
const maxAttempts = 5
const retiredRecognizers = ['ollama', 'pix2text', 'mathpix']
const nextLease = () => new Date(Date.now() + leaseDuration)

export async function resumeLegacyScanJobs() {
  if (!cvScanConfig()) return
  await prisma.digitalJob.updateMany({
    where: {
      recognizer: { in: retiredRecognizers }, kind: 'PROCESS',
      OR: [{ state: 'QUEUED' }, { state: 'RUNNING', leasedUntil: { lte: new Date() } },
        { state: 'FAILED', document: { ephemeralSource: true, validated: null } }],
      document: { sourceBytes: { gt: 0 } },
    },
    data: { recognizer: 'cv', state: 'QUEUED', attempt: 0, error: null, stage: null, token: null, leasedUntil: null },
  })
}

export async function claimJob() {
  const now = new Date()
  const stale = { state: 'RUNNING' as const, leasedUntil: { lte: now } }
  await prisma.digitalJob.updateMany({
    where: { ...stale, attempt: { gte: maxAttempts } },
    data: { state: 'FAILED', token: null, leasedUntil: null, error: 'The worker was interrupted too many times.' },
  })
  const available = cvScanConfig()
  const where = {
    OR: [{ state: 'QUEUED' as const }, stale],
    attempt: { lt: maxAttempts },
    AND: [{ OR: [{ recognizer: null }, ...(available ? [{ recognizer: { in: ['cv', ...retiredRecognizers] } }] : [])] }],
  }
  const candidate = await prisma.digitalJob.findFirst({
    where, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { id: true, recognizer: true },
  })
  if (!candidate) return null
  const token = randomUUID()
  return prisma.digitalJob.updateManyAndReturn({
    where: { id: candidate.id, ...where },
    data: { state: 'RUNNING', token, leasedUntil: nextLease(), attempt: { increment: 1 }, stage: 'Préparation',
      ...(candidate.recognizer && retiredRecognizers.includes(candidate.recognizer) && { recognizer: 'cv' }) },
    omit: { artifact: true },
  }).then(rows => rows[0] ?? null)
}

type ClaimedJob = Omit<DigitalJob, 'artifact'> & { token: string }

async function recognizeOriginals(recognizer: string | null, files: { mime: string; bytes: Uint8Array }[], signal: AbortSignal, progress: (value: string) => void) {
  if (recognizer === 'cv') return recognizeCvDocument(files, signal, progress)
  const input = { kind: 'PROCESS' as const, files: files.map(file => ({ mime: file.mime, data: Buffer.from(file.bytes).toString('base64') })) }
  return readProcessOutput(await runProcessor(input, signal, progress))
}

async function processDocument(job: ClaimedJob, document: { ownerId: string; ephemeralSource: boolean }, signal: AbortSignal, progress: (value: string) => void) {
  const files = await prisma.digitalOriginal.findMany({
    where: { documentId: job.documentId }, select: { mime: true, bytes: true }, orderBy: { ordinal: 'asc' },
  })
  const result = await recognizeOriginals(job.recognizer, files, signal, progress)
  const { ownerId, ephemeralSource } = document
  const { blocks, warnings, bytesTotal: pageBytes } = result
  if (ephemeralSource && !blocks.length) throw new ProcessorError('Aucune région lisible. Essayez une autre image.')
  await prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const { count } = await tx.digitalJob.updateMany({
      where: matchesJob(job.id, job.token),
      data: { state: 'SUCCEEDED', token: null, leasedUntil: null, stage: null },
    })
    if (!count) return
    const previous = await tx.digitalDocument.findUniqueOrThrow({
      where: { id: job.documentId }, select: { pageBytes: true },
    })
    await checkAssetQuota(tx, ownerId, pageBytes - previous.pageBytes)
    const { latest } = await tx.digitalDocument.update({
      where: { id: job.documentId, latest: { lt: 60 } },
      data: { latest: { increment: 1 }, pageBytes }, select: { latest: true },
    })
    await tx.digitalPage.deleteMany({ where: { documentId: job.documentId } })
    await tx.digitalPage.createMany({ data: result.pages.map(page => ({ ...page, documentId: job.documentId })) })
    await tx.digitalVersion.create({
      data: { documentId: job.documentId, number: latest, kind: 'DRAFT', blocks, warnings, engine: result.engine },
    })
  }, { timeout: 20_000 })
}

async function exportDocument(job: ClaimedJob, document: { ownerId: string; sourceId: string | null; title: string }, signal: AbortSignal) {
  if (job.kind === 'PROCESS' || !job.target) throw new ProcessorError('The export version is missing.')
  const version = await prisma.digitalVersion.findUniqueOrThrow({
    where: { documentId_number: { documentId: job.documentId, number: job.target } }, select: { blocks: true },
  })
  const blocks = blocksSchema.parse(version.blocks)
  const pageNumbers = [...new Set(blocks.filter(block => block.kind === 'FIGURE').map(block => block.page))]
  const pageFiles = await prisma.digitalPage.findMany({
    where: { documentId: document.sourceId ?? job.documentId, number: { in: pageNumbers } }, select: { number: true, preview: true },
  })
  const pages = Object.fromEntries(pageFiles.map(page => [page.number, Buffer.from(page.preview).toString('base64')]))
  const output = checkExport(await runProcessor({ kind: job.kind, title: job.targetTitle ?? document.title, blocks, pages }, signal, () => {}), job.kind)
  await prisma.$transaction(async tx => {
    await lockOwner(tx, document.ownerId)
    const { count } = await tx.digitalJob.updateMany({
      where: matchesJob(job.id, job.token),
      data: { state: 'SUCCEEDED', artifact: new Uint8Array(output), size: output.length, token: null, leasedUntil: null, stage: null },
    })
    if (!count) return
    await checkAssetQuota(tx, document.ownerId, output.length)
    await tx.digitalDocument.update({ where: { id: job.documentId }, data: { exportBytes: { increment: output.length } } })
  }, { timeout: 20_000 })
}

export async function runJob(job: Omit<DigitalJob, 'artifact'>, shutdown: AbortSignal) {
  if (!job.token) return
  const running = { ...job, token: job.token }
  const controller = new AbortController()
  const signal = AbortSignal.any([shutdown, controller.signal])
  let stage = job.kind === 'PROCESS' ? 'Analyse du document' : 'Préparation de l’export'
  let updating = false
  const heartbeat = setInterval(() => {
    if (updating || signal.aborted) return
    updating = true
    void prisma.digitalJob.updateMany({
      where: matchesJob(job.id, running.token), data: { leasedUntil: nextLease(), stage },
    }).then(({ count }) => { if (!count) controller.abort() }, () => controller.abort())
      .finally(() => { updating = false })
  }, 4000)
  try {
    const document = await prisma.digitalDocument.findUniqueOrThrow({
      where: { id: job.documentId }, select: { ownerId: true, sourceId: true, title: true, ephemeralSource: true },
    })
    if (job.kind === 'PROCESS') await processDocument(running, document, signal, value => { stage = value })
    else await exportDocument(running, document, signal)
  } catch (error) {
    if (shutdown.aborted) {
      await prisma.digitalJob.updateMany({
        where: matchesJob(job.id, running.token),
        data: { state: job.attempt >= maxAttempts ? 'FAILED' : 'QUEUED', token: null, leasedUntil: null, stage: null },
      })
      return
    }
    const message = error instanceof ProcessorError || error instanceof HttpError ? error.message : 'Document processing failed.'
    await prisma.digitalJob.updateMany({
      where: matchesJob(job.id, running.token),
      data: { state: 'FAILED', token: null, leasedUntil: null, error: message.slice(0, 240) },
    })
  } finally {
    clearInterval(heartbeat)
  }
}
