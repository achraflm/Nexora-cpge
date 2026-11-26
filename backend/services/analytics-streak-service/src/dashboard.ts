import { prisma } from './db'
import { localDate } from './streak'
import { summarizeDashboard } from './dashboard-summary'
import { loadBusinessActivity } from './activity-sources'

export async function dashboard(userId: string, requestedYear?: number) {
  const today = localDate(new Date())
  const year = requestedYear ?? Number(today.slice(0, 4))
  const start = new Date(Date.UTC(year, 0, 1))
  const end = new Date(Date.UTC(year, 11, 31))
  const todayDate = new Date(`${today}T00:00:00Z`)
  const engagement = prisma.$transaction([
    prisma.dailyActivityLog.findMany({
      where: { userId, activityDate: { gte: start, lte: end < todayDate ? end : todayDate } },
      select: { activityDate: true, subjectCode: true, studyMinutes: true, lessonsRead: true },
      orderBy: { activityDate: 'desc' },
    }),
    prisma.userStreak.findUnique({ where: { userId } }),
    prisma.recentDocument.findMany({
      where: { userId }, take: 4,
      orderBy: [{ openedAt: 'desc' }, { section: 'asc' }, { documentId: 'asc' }, { part: 'asc' }],
      select: { section: true, documentId: true, part: true, title: true, subjectCode: true, openedAt: true },
    }),
    prisma.dailyActivityLog.groupBy({ by: ['activityDate'], where: { userId, activityDate: { lte: todayDate } }, orderBy: { activityDate: 'asc' } }),
  ], { isolationLevel: 'RepeatableRead' })
  const [business, [logs, savedStreak, recentDocuments, activeDays]] = await Promise.all([loadBusinessActivity(userId), engagement])
  return summarizeDashboard({ today, year }, logs, savedStreak, recentDocuments, business,
    activeDays.map(({ activityDate }) => activityDate.toISOString().slice(0, 10)))
}
