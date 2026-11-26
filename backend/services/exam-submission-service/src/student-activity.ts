import { groupStudentActivity, studentActivityHandler } from '@cnc/common'
import { prisma } from './db'
import type { Prisma, StudentActivityType, StudyWorkKind } from './generated/prisma'

const submissionType = { td: 'TD_SUBMITTED', concours: 'CONCOURS_SUBMITTED', probleme: 'PROBLEM_SUBMITTED' } as const

export async function recordSubmission(tx: Prisma.TransactionClient, key: { userId: string; kind: StudyWorkKind; resourceId: string }, occurredAt: Date) {
  if (key.kind === 'cours') return
  const type: StudentActivityType = submissionType[key.kind]
  await tx.studentActivityEvent.createMany({
    data: { userId: key.userId, resourceId: key.resourceId, type, occurredAt },
    skipDuplicates: true,
  })
}

export const examActivity = studentActivityHandler(async userId => {
  const events = await prisma.studentActivityEvent.findMany({
    where: { userId }, select: { occurredAt: true, type: true },
  })
  return groupStudentActivity(events.map(event => ({ ...event, subjectCode: null })))
})
