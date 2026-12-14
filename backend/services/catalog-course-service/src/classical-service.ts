import { open } from 'node:fs/promises'
import { HttpError, type AuthUser } from '@cnc/common'
import { prisma } from './db'
import type { ClassicProgress, Prisma } from './generated/prisma'
import type { ClassicalDocumentKind, ClassicalFilters, ProblemEdit, ProblemProgress, ProblemReview } from './classical-input'
import { correctionAvailable, publicationErrors, publicMetadata, transitionAllowed, type ProblemInput } from './classical-policy'
import { storagePath } from './resource-files'
import { recordCatalogActivity } from './student-activity'

type ProblemRow = Prisma.ClassicProblemGetPayload<{ include: { subject: true } }> & { progress?: ClassicProgress[] }
type Metadata = ProblemInput['metadata']
type Source = Metadata['statement']
const listLimit = 1000

function evidenceOf(row: ProblemRow) {
  // Editorial metadata is persisted as JSON after validation by problemInput.
  return { metadata: row.metadata as Metadata, correctionStatus: row.correctionStatus, tracks: row.tracks }
}

function serialize(row: ProblemRow, admin: boolean) {
  const evidence = evidenceOf(row)
  return {
    ...row, metadata: admin ? row.metadata : publicMetadata(evidence),
    correctionAvailable: correctionAvailable(evidence), progress: row.progress?.[0] || null,
  }
}

async function findLocalPdf(source: Source) {
  const resource = source.resourceId ? await prisma.educationalResource.findUnique({ where: { id: source.resourceId } }) : null
  return resource?.format === 'PDF' && resource.revision === source.resourceRevision ? resource : null
}

async function verifyAttachments(metadata: Metadata) {
  for (const source of [metadata.statement, metadata.correction]) {
    if (source?.access !== 'LOCAL') continue
    if (!await findLocalPdf(source)) {
      throw new HttpError(409, 'Le PDF original a changé ou est introuvable. Sélectionnez à nouveau le document et vérifiez-le.')
    }
  }
}

async function readableProblem(row: ProblemRow) {
  if (row.state !== 'PUBLISHED') return false
  const evidence = evidenceOf(row)
  const { copyrightReviewed, statement, correction } = evidence.metadata
  if (!copyrightReviewed) return false
  const sources = [statement, ...(correctionAvailable(evidence) ? [correction] : [])]
  for (const source of sources) {
    if (source?.access !== 'LOCAL' || !source.resourceId || !source.licenseEvidence) return false
    const resource = await findLocalPdf(source)
    if (!resource) return false
    try {
      const file = await open(storagePath(resource.storageKey), 'r')
      try {
        const header = Buffer.alloc(5)
        const { bytesRead } = await file.read(header, 0, 5, 0)
        if (bytesRead !== 5 || header.toString() !== '%PDF-') return false
      } finally {
        await file.close()
      }
    } catch {
      return false
    }
  }
  return true
}

export async function getVisibleProblem(id: string, actor: AuthUser) {
  const row = await prisma.classicProblem.findUnique({
    where: { id }, include: { subject: true, progress: { where: { userId: actor.id } } },
  })
  if (!row || (actor.role !== 'ADMIN' && !await readableProblem(row))) throw new HttpError(404, 'Problème introuvable.')
  return row
}

export async function listProblems(filters: ClassicalFilters, actor: AuthUser) {
  const admin = actor.role === 'ADMIN'
  const { subject, level, track, chapter, difficulty, type, q, personal, correction, state } = filters
  const rows = await prisma.classicProblem.findMany({
    where: {
      state: admin ? state : 'PUBLISHED', subject: subject ? { code: subject } : undefined,
      level, tracks: track ? { has: track } : undefined, chapterLabel: chapter, difficulty, problemType: type,
      ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { chapterLabel: { contains: q, mode: 'insensitive' } }] } : {}),
      ...(personal ? { progress: { some: { userId: actor.id,
        ...(personal === 'favorite' ? { favorite: true } : personal === 'saved' ? { saved: true } : { status: { not: 'NOT_STARTED' } }),
      } } } : {}),
    },
    include: { subject: true, progress: { where: { userId: actor.id } } },
    orderBy: [{ title: 'asc' }, { id: 'asc' }], take: listLimit,
  })
  const visible: ProblemRow[] = []
  for (const row of rows) if (admin || await readableProblem(row)) visible.push(row)
  const problems = visible.map(row => serialize(row, admin)).filter(row => {
    if (correction === 'available') return row.correctionAvailable
    if (correction === 'pending') return ['UNVERIFIED', 'PENDING_VERIFICATION'].includes(row.correctionStatus)
    return !correction || !row.correctionAvailable
  })
  return { problems, total: problems.length, limit: listLimit }
}

export async function getProblem(id: string, actor: AuthUser) {
  return serialize(await getVisibleProblem(id, actor), actor.role === 'ADMIN')
}

export async function getProblemDocumentKey(id: string, actor: AuthUser, kind: ClassicalDocumentKind) {
  const row = await getVisibleProblem(id, actor)
  const evidence = evidenceOf(row)
  if (kind === 'correction' && !correctionAvailable(evidence)) throw new HttpError(404, 'Corrigé authentifié indisponible.')
  const source = evidence.metadata[kind]
  if (source?.access !== 'LOCAL' || !source.resourceId || !source.licenseEvidence || !evidence.metadata.copyrightReviewed) {
    throw new HttpError(403, 'Consultation locale non autorisée.')
  }
  await verifyAttachments(evidence.metadata)
  const resource = await prisma.educationalResource.findUniqueOrThrow({ where: { id: source.resourceId } })
  return resource.storageKey
}

export async function getProblemReviews(id: string, actor: AuthUser) {
  const row = await getVisibleProblem(id, actor)
  return prisma.classicReview.findMany({ where: { problemId: row.id }, orderBy: { createdAt: 'desc' } })
}

async function problemData(input: ProblemInput) {
  await verifyAttachments(input.metadata)
  const subject = await prisma.subject.findUnique({ where: { code: input.subject } })
  if (!subject) throw new HttpError(400, 'Matière non configurée.')
  if (input.chapterId) {
    const chapter = await prisma.chapter.findUnique({ where: { id: input.chapterId } })
    if (!chapter || chapter.subjectId !== subject.id || chapter.studyLevel !== input.level) {
      throw new HttpError(400, 'Chapitre incompatible avec la matière ou le niveau.')
    }
  }
  const { subject: _subject, ...data } = input
  return { ...data, subjectId: subject.id }
}

export async function createProblem(input: ProblemInput) {
  const data = await problemData(input)
  const row = await prisma.classicProblem.create({ data, include: { subject: true } })
  return serialize(row, true)
}

function revisionConflict() {
  return new HttpError(409, 'Cette fiche a changé. Rechargez-la.')
}

export async function editProblem(id: string, actor: AuthUser, edit: ProblemEdit) {
  const row = await getVisibleProblem(id, actor)
  const data = await problemData(edit.problem)
  await prisma.$transaction(async tx => {
    const result = await tx.classicProblem.updateMany({
      where: { id: row.id, revision: edit.revision }, data: { ...data, state: 'DISCOVERED', revision: { increment: 1 } },
    })
    if (!result.count) throw revisionConflict()
    await tx.classicReview.create({ data: {
      problemId: row.id, actorId: actor.id, fromState: row.state, toState: 'DISCOVERED',
      note: 'Métadonnées modifiées ; validation à reprendre.',
    } })
  })
  return getProblem(id, actor)
}

export async function reviewProblem(id: string, actor: AuthUser, review: ProblemReview) {
  const row = await getVisibleProblem(id, actor)
  if (!transitionAllowed(row.state, review.state)) throw new HttpError(400, 'Respectez les étapes de vérification.')
  const evidence = evidenceOf(row)
  const issues = publicationErrors(evidence, review.state)
  await verifyAttachments(evidence.metadata)
  if (issues.length) throw new HttpError(400, issues.join(' '))
  await prisma.$transaction(async tx => {
    const result = await tx.classicProblem.updateMany({
      where: { id: row.id, revision: review.revision, state: row.state },
      data: { state: review.state, revision: { increment: 1 } },
    })
    if (!result.count) throw revisionConflict()
    await tx.classicReview.create({ data: {
      problemId: row.id, actorId: actor.id, fromState: row.state, toState: review.state, note: review.note,
    } })
  })
  return getProblem(id, actor)
}

export async function saveProblemProgress(row: ProblemRow, userId: string, data: ProblemProgress) {
  const evidence = evidenceOf(row)
  if (data.status === 'CORRECTION_CONSULTED' && !correctionAvailable(evidence)) {
    throw new HttpError(400, 'Corrigé authentifié indisponible.')
  }
  if (data.bookmarks?.some(bookmark => bookmark.document === 'correction') && !correctionAvailable(evidence)) {
    throw new HttpError(400, 'Signet de corrigé indisponible.')
  }
  const now = new Date()
  const timestamps = {
    ...(data.status && data.status !== 'NOT_STARTED' ? { lastAttemptedAt: now } : {}),
    ...(data.status === 'STATEMENT_COMPLETED' ? { completedAt: now } : {}),
    ...(data.status === 'MASTERED' ? { masteredAt: now } : {}),
  }
  return prisma.$transaction(async tx => {
    const key = { problemId: row.id, userId }
    // Empty progress patches also use a native upsert and serialize against concurrent writes.
    const saved = await tx.classicProgress.upsert({
      where: { problemId_userId: key }, create: { ...key, ...data, ...timestamps }, update: { ...data, ...timestamps, updatedAt: now },
    })
    if (data.status === 'STATEMENT_COMPLETED' || data.status === 'MASTERED') {
      await recordCatalogActivity(tx, { userId, type: 'PROBLEM_COMPLETED', resourceId: row.id, subjectCode: row.subject.code, occurredAt: now })
    }
    return saved
  })
}
