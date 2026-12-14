import { groupStudentActivity, studentActivityHandler } from '@cnc/common'
import { prisma } from './db'
import type { Prisma, StudentActivityType, SubjectCode } from './generated/prisma'

export async function recordCatalogActivity(tx: Prisma.TransactionClient, event: {
  userId: string; type: StudentActivityType; resourceId: string; subjectCode: SubjectCode; occurredAt: Date
}) {
  await tx.studentActivityEvent.createMany({ data: event, skipDuplicates: true })
}

export const catalogActivity = studentActivityHandler(async userId => {
  const events = await prisma.studentActivityEvent.findMany({
    where: { userId }, select: { occurredAt: true, type: true, subjectCode: true },
  })
  return groupStudentActivity(events.map(event => ({ ...event, subjectCode: event.subjectCode === 'CHEM' ? 'PHYS' : event.subjectCode })))
})
