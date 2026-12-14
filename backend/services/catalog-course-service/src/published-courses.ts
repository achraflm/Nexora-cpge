import { Router } from 'express'
import { z } from 'zod'
import { currentUser, HttpError, requireUser } from '@cnc/common'
import { Prisma } from './generated/prisma'
import { prisma } from './db'
import { materialFields, materialOrder } from './chapter-materials'
import { recordCatalogActivity } from './student-activity'

export const publishedCourses = Router()
publishedCourses.use(requireUser(), (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store')
  next()
})

const editorial = { not: Prisma.DbNull }
const filters = z.strictObject({
  subject: z.enum(['MATH', 'PHYS', 'SI', 'INFO', 'CHEM']).optional(),
  level: z.enum(['SUP', 'SPE']).optional(),
  filiere: z.enum(['MPSI', 'MP', 'PSI', 'TSI']).optional(),
})

publishedCourses.get('/chapters', async (req, res) => {
  const { subject, level, filiere } = filters.parse(req.query)
  const chapters = await prisma.chapter.findMany({
    where: {
      subject: subject ? { code: subject } : undefined,
      studyLevel: level,
      targetFilieres: filiere ? { has: filiere } : undefined,
      lessons: { some: { editorial } },
    },
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
    include: {
      subject: { select: { code: true } },
      lessons: {
        where: { editorial },
        orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
        include: {
          exercises: {
            where: { editorial },
            orderBy: { ref: 'asc' },
            include: {
              attempts: {
                where: { userId: currentUser(req).id },
                select: { resolutionStatus: true },
                orderBy: [{ attemptedAt: 'desc' }, { id: 'desc' }],
                take: 1,
              },
            },
          },
        },
      },
    },
  })
  const materials = filiere === 'PSI' || filiere === 'TSI' ? [] : await prisma.chapterMaterial.findMany({
    where: { status: 'PUBLISHED', subject, level, AND: filiere ? [{ level: filiere === 'MPSI' ? 'SUP' : 'SPE' }] : undefined },
    select: materialFields,
    orderBy: [...materialOrder],
  })
  const courseChapters = chapters.map(chapter => ({
    ...chapter,
    lessons: chapter.lessons.map(lesson => {
      const editorial = lesson.editorial
      if (!editorial || typeof editorial !== 'object' || Array.isArray(editorial)) return lesson
      const { quiz: _legacyQuiz, ...courseEditorial } = editorial
      return { ...lesson, editorial: courseEditorial }
    }),
  }))
  res.json({ chapters: courseChapters, materials })
})

const attemptInput = z.strictObject({
  requestId: z.uuid(),
  resolutionStatus: z.enum(['MASTERED', 'WITH_HINT', 'TO_REVIEW']),
  usedMode: z.enum(['BIBMATH', 'PDF']),
  hintUsed: z.boolean(),
})

publishedCourses.post('/exercises/:id/attempts', requireUser('STUDENT'), async (req, res) => {
  const id = z.uuid().parse(req.params.id)
  const { requestId, ...attempt } = attemptInput.parse(req.body)
  const userId = currentUser(req).id
  const key = { userId, exerciseId: id, requestId }
  await prisma.$transaction(async tx => {
    const previous = await tx.exerciseAttempt.findUnique({ where: { userId_exerciseId_requestId: key } })
    if (previous) {
      checkAttemptReplay(previous, attempt)
      return
    }
    const exercise = await tx.exercise.findFirst({
      where: { id, editorial, lesson: { editorial } },
      select: { lesson: { select: { chapter: { select: { subject: { select: { code: true } } } } } } },
    })
    if (!exercise) throw new HttpError(404, 'Exercice indisponible.', 'NOT_FOUND')
    const result = await tx.exerciseAttempt.createMany({
      data: { ...key, ...attempt, timeSpentSec: 0, attemptedAt: new Date() }, skipDuplicates: true,
    })
    const saved = await tx.exerciseAttempt.findUniqueOrThrow({ where: { userId_exerciseId_requestId: key } })
    checkAttemptReplay(saved, attempt)
    if (result.count && attempt.resolutionStatus !== 'TO_REVIEW') {
      await recordCatalogActivity(tx, {
        userId, type: 'EXERCISE_RESOLVED', resourceId: id,
        subjectCode: exercise.lesson.chapter.subject.code, occurredAt: saved.attemptedAt,
      })
    }
  })
  res.sendStatus(204)
})

type AttemptRating = Omit<z.infer<typeof attemptInput>, 'requestId'>

function checkAttemptReplay(saved: AttemptRating, attempt: AttemptRating) {
  if (saved.resolutionStatus !== attempt.resolutionStatus || saved.usedMode !== attempt.usedMode || saved.hintUsed !== attempt.hintUsed) {
    throw new HttpError(409, 'Identifiant de soumission déjà utilisé pour une autre évaluation.', 'ATTEMPT_CONFLICT')
  }
}
