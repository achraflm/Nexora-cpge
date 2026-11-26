import type { ActivityGroup } from '@cnc/common'
import type { DailyActivityLog, RecentDocument, UserStreak } from './generated/prisma'
import { daysBetween, updateStreak, type StreakState } from './streak'

const subjects = { MATH: 'Mathématiques', PHYS: 'Physique-Chimie', SI: 'Sciences de l’ingénieur', INFO: 'Informatique', LANG: 'Langues' }

type DailyTelemetry = Pick<DailyActivityLog, 'activityDate' | 'subjectCode' | 'studyMinutes' | 'lessonsRead'>
type Recent = Omit<RecentDocument, 'userId'>
type SavedStreak = Pick<UserStreak, 'currentStreak' | 'longestStreak' | 'lastActiveDate'>
const businessCounters = {
  EXERCISE_RESOLVED: 'exercisesSolved', PROBLEM_COMPLETED: 'problemsCompleted',
  TD_SUBMITTED: 'tdSubmitted', CONCOURS_SUBMITTED: 'concoursSubmitted', PROBLEM_SUBMITTED: 'problemsWritten',
} as const satisfies Record<ActivityGroup['type'], string>

function activityStreak(today: string, saved: SavedStreak | null, dates: readonly string[]) {
  const ordered = [...new Set(dates.filter(date => date <= today))].sort()
  const reconstructed = ordered.reduce(updateStreak, { currentStreak: 0, longestStreak: 0, lastActiveDate: null } as StreakState)
  const savedDate = saved?.lastActiveDate?.toISOString().slice(0, 10)
  const extended = saved && savedDate && savedDate <= today
    ? ordered.filter(date => date > savedDate).reduce(updateStreak, { ...saved, lastActiveDate: savedDate })
    : null
  const current = (date: string | null | undefined, count: number) => date && date <= today && daysBetween(date, today) <= 1 ? count : 0
  return {
    current: Math.max(current(reconstructed.lastActiveDate, reconstructed.currentStreak), current(extended?.lastActiveDate, extended?.currentStreak ?? 0)),
    longest: Math.max(reconstructed.longestStreak, extended?.longestStreak ?? 0, saved?.longestStreak ?? 0),
  }
}

export function summarizeDashboard(
  { today, year }: { today: string; year: number },
  logs: readonly DailyTelemetry[],
  savedStreak: SavedStreak | null,
  recentDocuments: readonly Recent[],
  business: readonly ActivityGroup[],
  activeDays: readonly string[],
) {
  const totals = {
    studyMinutes: 0, lessonsRead: 0, exercisesSolved: 0, problemsWritten: 0, qcmCompleted: 0,
    copiesSubmitted: 0, tdSubmitted: 0, concoursSubmitted: 0, problemsCompleted: 0,
  }
  const bySubject = Object.entries(subjects).map(([code, name]) => ({ code, name, studyMinutes: 0, lessonsRead: 0, exercisesSolved: 0 }))
  const subjectTotals = new Map(bySubject.map(subject => [subject.code, subject]))
  const minutesByDate = new Map<string, number>()
  const recent = new Map<string, { date: string; subject: string; minutes: number; lessons: number; exercises: number }>()
  const activityFor = (date: string, code: keyof typeof subjects) => {
    const key = `${date}:${code}`
    const row = recent.get(key) ?? { date, subject: subjects[code], minutes: 0, lessons: 0, exercises: 0 }
    recent.set(key, row)
    return row
  }
  for (const log of logs) {
    totals.studyMinutes += log.studyMinutes
    totals.lessonsRead += log.lessonsRead
    const subject = subjectTotals.get(log.subjectCode)!
    subject.studyMinutes += log.studyMinutes
    subject.lessonsRead += log.lessonsRead
    const date = log.activityDate.toISOString().slice(0, 10)
    const row = activityFor(date, log.subjectCode)
    row.minutes += log.studyMinutes
    row.lessons += log.lessonsRead
    minutesByDate.set(date, (minutesByDate.get(date) || 0) + log.studyMinutes)
  }
  for (const group of business) {
    if (!group.date.startsWith(`${year}-`) || group.date > today) continue
    totals[businessCounters[group.type]] += group.count
    if (group.type === 'EXERCISE_RESOLVED' && group.subjectCode) {
      subjectTotals.get(group.subjectCode)!.exercisesSolved += group.count
      activityFor(group.date, group.subjectCode).exercises += group.count
    }
  }
  totals.copiesSubmitted = totals.tdSubmitted + totals.concoursSubmitted + totals.problemsWritten
  return {
    today, year, totals, subjects: bySubject,
    streak: activityStreak(today, savedStreak, [...activeDays, ...business.map(group => group.date)]),
    heatmap: [...minutesByDate].map(([date, minutes]) => ({ date, minutes })),
    recent: [...recent.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    recentDocuments: recentDocuments.map(({ subjectCode, ...document }) => ({ ...document, subject: subjects[subjectCode] })),
  }
}
