import { HttpError } from '@cnc/common'
import { prisma } from './db'
import { imageExtensions, type parseStudyWorkDeposit, type StudyWorkTarget } from './study-work-input'
import { recordSubmission } from './student-activity'

type StudyWorkKey = StudyWorkTarget & { userId: string }
type StudyWorkDeposit = Awaited<ReturnType<typeof parseStudyWorkDeposit>>

const workFields = { kind: true, resourceId: true, title: true, photoType: true, updatedAt: true } as const
const fullWorkFields = { ...workFields, latex: true, transcriptionStatus: true } as const

function publicWork<T extends { photoType: string | null; latex: string }>(work: T) {
  const { photoType, ...details } = work
  return { ...details, imageExtension: photoType ? imageExtensions[photoType] ?? null : null, hasLatex: Boolean(work.latex) }
}

export async function listStudyWork(userId: string) {
  const works = await prisma.studyWork.findMany({
    where: { userId },
    select: { ...workFields, latex: true, _count: { select: { scans: true } } },
    orderBy: { updatedAt: 'desc' },
  })
  return works.map(work => {
    const { latex: _latex, _count, ...metadata } = publicWork(work)
    return { ...metadata, hasLatex: metadata.hasLatex || _count.scans > 0 }
  })
}

export async function getStudyWork(key: StudyWorkKey) {
  const work = await prisma.studyWork.findUnique({
    where: { userId_kind_resourceId: key },
    select: { ...fullWorkFields, correction: true, scans: {
      orderBy: { createdAt: 'asc' }, select: { id: true, title: true },
    } },
  })
  return work ? { ...publicWork(work), hasLatex: Boolean(work.latex || work.scans.length) } : null
}

export async function getStudyWorkPhoto(key: StudyWorkKey) {
  const work = await prisma.studyWork.findUnique({
    where: { userId_kind_resourceId: key },
    select: { photo: true, photoType: true },
  })
  if (!work?.photo || !work.photoType || !imageExtensions[work.photoType]) {
    throw new HttpError(404, 'Photo introuvable.')
  }
  return { photo: Buffer.from(work.photo), photoType: work.photoType }
}

export async function saveStudyWork(key: StudyWorkKey, content: StudyWorkDeposit) {
  const work = await prisma.$transaction(async tx => {
    const saved = await tx.studyWork.upsert({
      where: { userId_kind_resourceId: key },
      update: content,
      create: { ...key, ...content },
      select: fullWorkFields,
    })
    await recordSubmission(tx, key, saved.updatedAt)
    return saved
  })
  return publicWork(work)
}
