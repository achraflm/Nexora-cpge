import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeDashboard } from './dashboard-summary'

test('dashboard aggregates daily counters across subjects and labels recent documents', () => {
  const activityDate = new Date('2026-11-18T00:00:00Z')
  const base = { activityDate, studyMinutes: 10, lessonsRead: 1 }
  const document = { section: 'cours', documentId: 'algebra', part: 'course', title: 'Algèbre', subjectCode: 'MATH', openedAt: activityDate } as const
  const summary = summarizeDashboard(
    { today: '2026-11-19', year: 2026 },
    [{ ...base, subjectCode: 'MATH' }, { ...base, subjectCode: 'PHYS' }],
    { currentStreak: 4, longestStreak: 7, lastActiveDate: activityDate },
    [document],
    [
      { date: '2026-11-18', type: 'EXERCISE_RESOLVED', subjectCode: 'MATH', count: 2 },
      { date: '2026-11-18', type: 'EXERCISE_RESOLVED', subjectCode: 'PHYS', count: 2 },
      { date: '2026-11-18', type: 'PROBLEM_SUBMITTED', subjectCode: null, count: 1 },
    ], ['2026-11-18'],
  )
  assert.deepEqual(summary.totals, {
    studyMinutes: 20, lessonsRead: 2, exercisesSolved: 4, problemsWritten: 1, qcmCompleted: 0,
    copiesSubmitted: 1, tdSubmitted: 0, concoursSubmitted: 0, problemsCompleted: 0,
  })
  assert.deepEqual(summary.heatmap, [{ date: '2026-11-18', minutes: 20 }])
  assert.equal(summary.subjects.find(({ code }) => code === 'INFO')?.studyMinutes, 0)
  assert.equal(summary.recentDocuments[0]?.subject, 'Mathématiques')
  assert.deepEqual(summary.streak, { current: 4, longest: 7 })
})

test('an expired or future streak is hidden while its record is retained', () => {
  for (const date of ['2026-11-17', '2026-11-20']) {
    const result = summarizeDashboard({ today: '2026-11-19', year: 2026 }, [], {
      currentStreak: 3, longestStreak: 8, lastActiveDate: new Date(date),
    }, [], [], [])
    assert.deepEqual(result.streak, { current: 0, longest: 8 })
    assert.deepEqual(result.heatmap, [])
  }
})
