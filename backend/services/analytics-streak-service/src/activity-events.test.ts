import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activityInput } from './activities'
import { summarizeDashboard } from './dashboard-summary'
import { groupStudentActivity } from '@cnc/common'

test('client telemetry cannot assert a resolution, submission, or QCM completion', () => {
  for (const type of ['exercise_solved', 'copy_submitted', 'qcm_completed']) {
    assert.equal(activityInput.safeParse({ type, subjectCode: 'MATH', itemId: 'item' }).success, false)
    assert.equal(activityInput.safeParse({ type, subjectCode: 'MATH', eventId: 'cd096bc3-877e-46be-bad1-622a7196c69e' }).success, false)
  }
})

test('the dashboard counts only business events for resolutions and copies', () => {
  const date = '2026-11-18'
  const result = summarizeDashboard({ today: '2026-11-19', year: 2026 }, [
    { activityDate: new Date(date), subjectCode: 'MATH', studyMinutes: 5, lessonsRead: 1 },
  ], null, [], [
    { date, type: 'EXERCISE_RESOLVED', subjectCode: 'MATH', count: 2 },
    { date, type: 'TD_SUBMITTED', subjectCode: null, count: 1 },
    { date, type: 'PROBLEM_COMPLETED', subjectCode: 'MATH', count: 1 },
    { date: '2025-12-31', type: 'PROBLEM_SUBMITTED', subjectCode: null, count: 3 },
  ], [date])
  assert.deepEqual(result.totals, {
    studyMinutes: 5, lessonsRead: 1, exercisesSolved: 2, problemsWritten: 0,
    qcmCompleted: 0, copiesSubmitted: 1, tdSubmitted: 1, concoursSubmitted: 0, problemsCompleted: 1,
  })
  assert.equal(result.subjects.find(subject => subject.code === 'MATH')?.exercisesSolved, 2)
  assert.equal(result.recent[0]?.exercises, 2)
  assert.deepEqual(result.streak, { current: 1, longest: 1 })
})

test('historical UTC events use the same Casablanca day as new events', () => {
  const event = { type: 'TD_SUBMITTED', subjectCode: null } as const
  assert.deepEqual(groupStudentActivity([
    { ...event, occurredAt: new Date('2026-11-18T23:30:00Z') },
    { ...event, occurredAt: new Date('2026-11-19T12:00:00Z') },
  ]), [{ ...event, date: '2026-11-19', count: 2 }])
})
