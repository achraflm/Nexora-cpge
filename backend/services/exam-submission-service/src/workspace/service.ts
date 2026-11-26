import { HttpError } from '@cnc/common'
import type { z } from 'zod'
import { prisma } from '../db'
import type { ScanStudyWorkInput } from '../study-work-input'
import { recordSubmission } from '../student-activity'
import type { Prisma } from '../generated/prisma'
import { needsRecognitionReview, type DigitalBlock, type ExportFormat } from '../../../../../shared/digitization/contracts'
import {
  blocksSchema, extractProblem, type documentFilter, type documentInput, type documentPatch,
  type folderInput, type folderPatch, type versionInput,
} from './domain'
import type { parseOriginals } from './uploads'
import { cvScanConfig, cvSourceSupported, scanPhotoSupported } from './cv-scan'
import { safeEquation } from '../../../../document-processor/equation.mjs'

const originalFields = { ordinal: true, name: true, mime: true, size: true } as const
const pageFields = { number: true, width: true, height: true } as const
const versionFields = { number: true, kind: true, engine: true, createdAt: true } as const
export const jobFields = { kind: true, state: true, attempt: true, target: true, targetTitle: true, stage: true, error: true, updatedAt: true, recognizer: true } as const
const documentFields = {
  id: true, folderId: true, sourceId: true, sourceVersion: true, sourceBlockId: true, kind: true, title: true,
  description: true, subject: true, level: true, courseRef: true, tdRef: true, concoursRef: true, problemRef: true,
  latest: true, validated: true, createdAt: true, updatedAt: true,
} as const
const ownerKey = (ownerId: string, id: string) => ({ ownerId_id: { ownerId, id } })
const missing = () => new HttpError(404, 'Document or folder not found.')
const busy = () => new HttpError(409, 'The document changed or the operation is unavailable.')
const maxOwnerBytes = 512 * 1024 * 1024
const maxDocuments = 100
const maxAttempts = 5

function validateEquations(blocks: readonly DigitalBlock[]) {
  const invalid = blocks.findIndex(block => block.kind === 'EQUATION' && !safeEquation(block.text))
  if (invalid >= 0) throw new HttpError(400, `Page ${blocks[invalid].page} : corrigez la formule du bloc ${invalid + 1} avant de confirmer.`)
}

export async function lockOwner(tx: Prisma.TransactionClient, ownerId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`digitization:${ownerId}`}, 0))`
}

export async function checkAssetQuota(tx: Prisma.TransactionClient, ownerId: string, additional: number) {
  const { _sum } = await tx.digitalDocument.aggregate({
    where: { ownerId }, _sum: { sourceBytes: true, pageBytes: true, exportBytes: true },
  })
  if ((_sum.sourceBytes ?? 0) + (_sum.pageBytes ?? 0) + (_sum.exportBytes ?? 0) + additional > maxOwnerBytes) {
    throw new HttpError(409, 'Workspace storage quota reached.')
  }
}

async function checkFolder(tx: Prisma.TransactionClient, ownerId: string, folderId?: string | null) {
  if (folderId && !await tx.digitalFolder.findUnique({ where: { ...ownerKey(ownerId, folderId), archivedAt: null }, select: { id: true } })) {
    throw missing()
  }
}

async function checkDocumentQuota(tx: Prisma.TransactionClient, ownerId: string) {
  if (await tx.digitalDocument.count({ where: { ownerId } }) >= maxDocuments) throw new HttpError(409, 'Document limit reached.')
}

async function checkQueueQuota(tx: Prisma.TransactionClient, ownerId: string) {
  if (await tx.digitalJob.count({ where: { document: { ownerId }, state: { in: ['QUEUED', 'RUNNING'] } } }) >= 5) {
    throw new HttpError(409, 'Five jobs are already pending. Wait for a job to finish.')
  }
}

async function owned(tx: Prisma.TransactionClient, ownerId: string, id: string) {
  const document = await tx.digitalDocument.findUnique({ where: ownerKey(ownerId, id) })
  if (!document) throw missing()
  return document
}

export function listFolders(ownerId: string, archived?: boolean) {
  return prisma.digitalFolder.findMany({
    where: { ownerId, archivedAt: archived ? { not: null } : null },
    omit: { ownerId: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }],
  })
}

export function createFolder(ownerId: string, input: z.infer<typeof folderInput>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    if (await tx.digitalFolder.count({ where: { ownerId } }) >= 100) throw new HttpError(409, 'Folder limit reached.')
    return tx.digitalFolder.create({ data: { ...input, ownerId }, omit: { ownerId: true } })
  })
}

export function updateFolder(ownerId: string, id: string, { archived, ...updated }: z.infer<typeof folderPatch>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const where = ownerKey(ownerId, id)
    if (!await tx.digitalFolder.findUnique({ where, select: { id: true } })) throw missing()
    return tx.digitalFolder.update({ where, data: { ...updated, archivedAt: archived === undefined ? undefined : archived ? new Date() : null }, omit: { ownerId: true } })
  })
}

export async function getFolder(ownerId: string, id: string) {
  const folder = await prisma.digitalFolder.findUnique({ where: ownerKey(ownerId, id), omit: { ownerId: true } })
  if (!folder) throw missing()
  return folder
}

export function deleteFolder(ownerId: string, id: string) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const where = ownerKey(ownerId, id)
    if (!await tx.digitalFolder.findUnique({ where, select: { id: true } })) throw missing()
    await tx.digitalDocument.updateMany({ where: { ownerId, folderId: id }, data: { folderId: null } })
    await tx.digitalFolder.delete({ where })
  })
}

export function listDocuments(ownerId: string, { q, archived, ...filters }: z.infer<typeof documentFilter>) {
  return prisma.digitalDocument.findMany({
    where: {
      ownerId, ...filters, ephemeralSource: false,
      AND: [
        archived === 'true' ? { folder: { archivedAt: { not: null } } } : { OR: [{ folderId: null }, { folder: { archivedAt: null } }] },
        q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {},
      ],
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    take: maxDocuments, select: { ...documentFields, jobs: { where: { kind: 'PROCESS' }, select: jobFields } },
  })
}

export function createDocument(ownerId: string, input: z.infer<typeof documentInput>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    await checkDocumentQuota(tx, ownerId)
    await checkFolder(tx, ownerId, input.folderId)
    return tx.digitalDocument.create({ data: { ownerId, ...input }, select: documentFields })
  })
}

export function updateDocument(ownerId: string, id: string, input: z.infer<typeof documentPatch>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    await owned(tx, ownerId, id)
    await checkFolder(tx, ownerId, input.folderId)
    return tx.digitalDocument.update({ where: ownerKey(ownerId, id), data: input, select: documentFields })
  })
}

async function pageScope(tx: Prisma.TransactionClient, document: { id: string; sourceId: string | null }) {
  if (!document.sourceId) return undefined
  const first = await tx.digitalVersion.findUniqueOrThrow({
    where: { documentId_number: { documentId: document.id, number: 1 } }, select: { blocks: true },
  })
  const numbers = blocksSchema.parse(first.blocks).map(block => block.page)
  return { gte: Math.min(...numbers), lte: Math.max(...numbers) }
}

export async function getDocument(ownerId: string, id: string) {
  const document = await prisma.digitalDocument.findUnique({
    where: ownerKey(ownerId, id), select: {
      ...documentFields, versions: { take: 60, orderBy: { number: 'desc' }, select: versionFields },
      jobs: { select: jobFields, orderBy: { kind: 'asc' } },
    },
  })
  if (!document) throw missing()
  const rootId = document.sourceId ?? id
  const [originals, pages, problems] = await Promise.all([
    prisma.digitalOriginal.findMany({ where: { documentId: rootId }, orderBy: { ordinal: 'asc' }, select: originalFields }),
    pageScope(prisma, document).then(number => prisma.digitalPage.findMany({
      where: { documentId: rootId, number }, orderBy: { number: 'asc' }, select: pageFields,
    })),
    prisma.digitalDocument.findMany({ where: { ownerId, sourceId: id }, select: { id: true, title: true, sourceBlockId: true } }),
  ])
  const provider = cvScanConfig() && cvSourceSupported(originals.map(file => file.mime))
    ? 'cv' : null
  return { ...document, originals, pages, problems, aiAvailable: Boolean(provider), recognitionProvider: provider }
}

export function saveOriginals(ownerId: string, id: string, originals: Awaited<ReturnType<typeof parseOriginals>>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if (document.sourceId || document.sourceBytes || document.ephemeralSource) throw busy()
    const sourceBytes = originals.reduce((total, original) => total + original.size, 0)
    await checkAssetQuota(tx, ownerId, sourceBytes)
    await tx.digitalOriginal.createMany({ data: originals.map(original => ({ ...original, documentId: id })) })
    await tx.digitalDocument.update({ where: { id }, data: { sourceBytes } })
    return { job: null }
  })
}

async function enqueueRecognition(tx: Prisma.TransactionClient, ownerId: string, id: string, recognizer: 'cv') {
  const where = { documentId_kind: { documentId: id, kind: 'PROCESS' as const } }
  const job = await tx.digitalJob.findUnique({ where, select: jobFields })
  if (job?.state === 'QUEUED' || job?.state === 'RUNNING') {
    if (job.recognizer === recognizer) return job
    throw busy()
  }
  await checkQueueQuota(tx, ownerId)
  return tx.digitalJob.upsert({
    where,
    create: { documentId: id, kind: 'PROCESS', recognizer },
    update: { state: 'QUEUED', recognizer, attempt: 0, error: null, stage: null, token: null, leasedUntil: null },
    select: jobFields,
  })
}

function localScanRecognizer(): 'cv' {
  if (!cvScanConfig()) throw new HttpError(503, 'Le moteur local de numérisation est indisponible.')
  return 'cv'
}

export function createScan(ownerId: string, id: string, originals: Awaited<ReturnType<typeof parseOriginals>>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const existing = await tx.digitalDocument.findUnique({ where: { id }, select: { ownerId: true, ephemeralSource: true } })
    if (existing) {
      if (existing.ownerId !== ownerId || !existing.ephemeralSource) throw busy()
      return
    }
    const [image] = originals
    if (originals.length !== 1 || !image?.mime.startsWith('image/')) throw new HttpError(400, 'Déposez une seule image.')
    const recognizer = localScanRecognizer()
    if (!scanPhotoSupported(image.bytes)) throw new HttpError(400, 'Image non prise en charge ou supérieure à 24 mégapixels.')
    await checkDocumentQuota(tx, ownerId)
    await checkAssetQuota(tx, ownerId, image.size)
    await tx.digitalDocument.create({ data: {
      id, ownerId, ephemeralSource: true, kind: 'COURSE', title: image.name.slice(0, 240),
      description: '', sourceBytes: image.size, originals: { create: image },
    } })
    await enqueueRecognition(tx, ownerId, id, recognizer)
  })
}

export function rerunScan(ownerId: string, id: string, base: number) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if (!document.ephemeralSource || document.validated || !document.sourceBytes ||
      document.latest !== base || base >= 60) throw busy()
    if (base > 0) {
      const version = await tx.digitalVersion.findUnique({
        where: { documentId_number: { documentId: id, number: base } }, select: { kind: true },
      })
      if (version?.kind !== 'DRAFT') throw busy()
    }
    return enqueueRecognition(tx, ownerId, id, localScanRecognizer())
  })
}

async function checkProcessingIdle(tx: Prisma.TransactionClient, id: string) {
  const running = await tx.digitalJob.count({
    where: { documentId: id, kind: 'PROCESS', state: { in: ['QUEUED', 'RUNNING'] } },
  })
  if (running) throw new HttpError(409, 'La numérisation est en cours. Attendez le nouveau brouillon.')
}

export function confirmScan(ownerId: string, id: string, version: number, work?: ScanStudyWorkInput, reviewed = false) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if (!document.ephemeralSource || document.latest !== version) throw busy()
    if (document.validated === version) {
      if (work && (document.studyWorkKind !== work.kind || document.studyWorkResourceId !== work.resourceId)) throw busy()
      return { number: version }
    }
    await checkProcessingIdle(tx, id)
    const where = { documentId_number: { documentId: id, number: version } }
    const draft = await tx.digitalVersion.findUnique({ where, select: { kind: true, blocks: true, warnings: true } })
    if (document.validated || !draft || draft.kind === 'VALIDATED') throw busy()
    const blocks = blocksSchema.parse(draft.blocks)
    if (!blocks.some(block => block.kind === 'FIGURE' || block.text.trim())) throw new HttpError(409, 'Aucun contenu lisible à confirmer.')
    validateEquations(blocks)
    if (!reviewed && (blocks.some(needsRecognitionReview) || (Array.isArray(draft.warnings) && draft.warnings.length > 0))) {
      throw new HttpError(409, 'Vérifiez les passages signalés avec l’original avant de confirmer.')
    }
    await tx.digitalVersion.update({ where, data: { kind: 'VALIDATED', blocks, warnings: [] } })
    await tx.digitalJob.deleteMany({ where: { documentId: id, kind: 'PROCESS' } })
    const key = work && { userId: ownerId, kind: work.kind, resourceId: work.resourceId }
    if (work && key) {
      const { title, correction } = work
      await tx.studyWork.upsert({
        where: { userId_kind_resourceId: key },
        create: { ...key, title, latex: '', correction },
        update: { title, correction },
      })
    }
    await tx.digitalDocument.update({ where: { id }, data: {
      validated: version,
      ...(work && { studyWorkKind: work.kind, studyWorkResourceId: work.resourceId }),
    } })
    if (key) await recordSubmission(tx, key, new Date())
    return { number: version }
  })
}

export function discardScan(ownerId: string, id: string) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await tx.digitalDocument.findUnique({ where: ownerKey(ownerId, id), select: { ephemeralSource: true, validated: true } })
    if (!document) return
    if (!document.ephemeralSource || document.validated) throw busy()
    await tx.digitalDocument.delete({ where: ownerKey(ownerId, id) })
  })
}

export function startDigitization(ownerId: string, id: string, recognizer: 'cv') {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if (!document.sourceBytes || document.sourceId || document.ephemeralSource || document.latest >= 60) throw busy()
    localScanRecognizer()
    const files = await tx.digitalOriginal.findMany({ where: { documentId: id }, select: { mime: true } })
    if (!cvSourceSupported(files.map(file => file.mime))) throw new HttpError(400, 'Le moteur local attend un PDF ou des photos.')
    return enqueueRecognition(tx, ownerId, id, recognizer)
  })
}

export async function getOriginal(ownerId: string, id: string, ordinal: number) {
  const document = await owned(prisma, ownerId, id)
  const original = await prisma.digitalOriginal.findUnique({
    where: { documentId_ordinal: { documentId: document.sourceId ?? id, ordinal } }, select: { bytes: true, mime: true, name: true },
  })
  if (!original) throw missing()
  return original
}

export async function getPage(ownerId: string, id: string, number: number, thumbnail: boolean) {
  const document = await owned(prisma, ownerId, id)
  const scope = await pageScope(prisma, document)
  if (scope && (number < scope.gte || number > scope.lte)) throw missing()
  const page = await prisma.digitalPage.findUnique({
    where: { documentId_number: { documentId: document.sourceId ?? id, number } },
    select: { preview: !thumbnail, thumbnail },
  })
  if (!page) throw missing()
  return thumbnail ? page.thumbnail : page.preview
}

export function changeProcessing(ownerId: string, id: string, action: 'cancel' | 'retry') {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    if ((await owned(tx, ownerId, id)).ephemeralSource) throw busy()
    if (action === 'retry') {
      localScanRecognizer()
      await checkQueueQuota(tx, ownerId)
    }
    const { count } = await tx.digitalJob.updateMany({
      where: {
        documentId: id, kind: 'PROCESS', state: { in: action === 'cancel' ? ['QUEUED', 'RUNNING'] : ['FAILED', 'CANCELLED'] },
        attempt: action === 'retry' ? { lt: maxAttempts } : undefined,
      },
      data: { state: action === 'cancel' ? 'CANCELLED' : 'QUEUED', ...(action === 'retry' && { recognizer: 'cv' }),
        stage: null, error: null, token: null, leasedUntil: null },
    })
    if (!count) throw busy()
    return tx.digitalJob.findUniqueOrThrow({ where: { documentId_kind: { documentId: id, kind: 'PROCESS' } }, select: jobFields })
  })
}

export async function getVersion(ownerId: string, id: string, number: number) {
  const version = await prisma.digitalVersion.findFirst({
    where: { documentId: id, number, document: { ownerId } }, omit: { documentId: true },
  })
  if (!version) throw missing()
  return version
}

export function addVersion(ownerId: string, id: string, input: z.infer<typeof versionInput>) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if ((document.ephemeralSource && (input.validate || document.validated)) || document.latest !== input.base || document.latest >= 60) throw busy()
    await checkProcessingIdle(tx, id)
    const scope = await pageScope(tx, document)
    const actualPages = await tx.digitalPage.findMany({
      where: { documentId: document.sourceId ?? id, number: scope }, select: { number: true },
    })
    const pages = new Set(actualPages.map(page => page.number))
    if (input.blocks.some(block => !pages.has(block.page))) throw new HttpError(400, 'A block references a missing source page.')
    if (input.validate && !input.blocks.some(block => block.kind === 'FIGURE' || block.text.trim())) {
      throw new HttpError(400, 'Add a transcription or figure before validation.')
    }
    if (input.validate) validateEquations(input.blocks)
    const baseVersion = await tx.digitalVersion.findUnique({
      where: { documentId_number: { documentId: id, number: input.base } }, select: { warnings: true },
    })
    const warnings = Array.isArray(baseVersion?.warnings)
      ? baseVersion.warnings.filter((warning): warning is string => typeof warning === 'string') : undefined
    if (input.validate && !input.reviewed && (input.blocks.some(needsRecognitionReview) || warnings?.length)) {
      throw new HttpError(409, 'Comparez les zones signalées à l’original avant de valider.')
    }
    const number = input.base + 1
    const { count } = await tx.digitalDocument.updateMany({
      where: { id, ownerId, latest: input.base }, data: { latest: number, validated: input.validate ? number : undefined },
    })
    if (!count) throw busy()
    return tx.digitalVersion.create({
      data: { documentId: id, number, kind: input.validate ? 'VALIDATED' : 'CORRECTED', blocks: input.blocks,
        warnings: input.validate ? [] : warnings },
      select: versionFields,
    })
  })
}

export function createProblem(ownerId: string, id: string, blockId: string, folderId?: string | null) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const parent = await owned(tx, ownerId, id)
    if (parent.kind !== 'CONCOURS' || !parent.validated) throw busy()
    await checkDocumentQuota(tx, ownerId)
    const targetFolder = folderId === undefined ? parent.folderId : folderId
    await checkFolder(tx, ownerId, targetFolder)
    const version = await tx.digitalVersion.findUniqueOrThrow({
      where: { documentId_number: { documentId: id, number: parent.validated } }, select: { blocks: true },
    })
    const blocks = extractProblem(blocksSchema.parse(version.blocks), blockId)
    return tx.digitalDocument.create({
      data: {
        ownerId, folderId: targetFolder, sourceId: id, sourceVersion: parent.validated, sourceBlockId: blockId,
        kind: 'PROBLEM', title: blocks[0].text.trim().slice(0, 240) || 'Problème', description: '',
        subject: parent.subject, level: parent.level, courseRef: parent.courseRef, concoursRef: parent.concoursRef,
        latest: 1, validated: 1, versions: { create: { number: 1, kind: 'VALIDATED', blocks } },
      },
      select: documentFields,
    })
  })
}

export function queueExport(ownerId: string, id: string, format: ExportFormat) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, ownerId)
    const document = await owned(tx, ownerId, id)
    if (!document.validated) throw busy()
    const existing = await tx.digitalJob.findUnique({
      where: { documentId_kind: { documentId: id, kind: format } }, select: { ...jobFields, id: true, size: true },
    })
    if (existing?.target === document.validated && existing.targetTitle === document.title && ['QUEUED', 'RUNNING', 'SUCCEEDED'].includes(existing.state)) return existing
    if (existing && ['QUEUED', 'RUNNING'].includes(existing.state)) throw busy()
    await checkQueueQuota(tx, ownerId)
    if (existing?.size) {
      await tx.digitalDocument.update({ where: { id }, data: { exportBytes: { decrement: existing.size } } })
    }
    const data = { target: document.validated, targetTitle: document.title, state: 'QUEUED' as const, stage: null, error: null, token: null, leasedUntil: null }
    return tx.digitalJob.upsert({
      where: { documentId_kind: { documentId: id, kind: format } },
      create: { documentId: id, kind: format, ...data },
      update: { ...data, artifact: null, size: 0, attempt: 0 }, select: jobFields,
    })
  })
}

export async function getExport(ownerId: string, id: string, format: ExportFormat) {
  const document = await owned(prisma, ownerId, id)
  const job = await prisma.digitalJob.findFirst({
    where: { documentId: id, kind: format, state: 'SUCCEEDED', target: document.validated, targetTitle: document.title }, select: { artifact: true },
  })
  if (!job?.artifact) throw missing()
  return job.artifact
}
