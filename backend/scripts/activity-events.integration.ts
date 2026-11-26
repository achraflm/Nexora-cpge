import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createServiceApp, HEADER_INTERNAL_SECRET, HEADER_USER_ID, HEADER_USER_ROLE } from '@cnc/common'
import { Router } from 'express'

for (const schema of ['catalog', 'exam', 'analytics']) {
  const value = process.env[`${schema.toUpperCase()}_DATABASE_URL`]
  const url = value ? new URL(value) : null
  if (!url || !['localhost', '127.0.0.1'].includes(url.hostname) || url.pathname !== '/nexora_activity_events_test' || url.searchParams.get('schema') !== schema) {
    throw new Error('Use a disposable local nexora_activity_events_test database for catalog, exam and analytics.')
  }
}

const { prisma: catalog } = await import('../services/catalog-course-service/src/db')
const { prisma: exam } = await import('../services/exam-submission-service/src/db')
const { prisma: analytics } = await import('../services/analytics-streak-service/src/db')
const { publishedCourses } = await import('../services/catalog-course-service/src/published-courses')
const { catalogActivity } = await import('../services/catalog-course-service/src/student-activity')
const { studyWorkRouter } = await import('../services/exam-submission-service/src/study-work.routes')
const { examActivity } = await import('../services/exam-submission-service/src/student-activity')
const { dashboard } = await import('../services/analytics-streak-service/src/dashboard')
const { confirmScan } = await import('../services/exam-submission-service/src/workspace/service')

const userId = randomUUID()
const secret = randomUUID()
process.env.INTERNAL_SECRET = secret
const internal = { [HEADER_INTERNAL_SECRET]: secret }
const student = { ...internal, [HEADER_USER_ID]: userId, [HEADER_USER_ROLE]: 'STUDENT', 'Content-Type': 'application/json' }
const servers: Server[] = []

async function listen(name: string, router: Router) {
  const server = createServiceApp({ name, router, internalSecret: secret }).listen(0, '127.0.0.1')
  servers.push(server)
  await once(server, 'listening')
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

try {
  const subject = await catalog.subject.upsert({
    where: { code: 'MATH' }, update: {}, create: { code: 'MATH', name: 'Maths', coeffMP: 1, coeffPSI: 1, coeffTSI: 1 },
  })
  const chapter = await catalog.chapter.create({
    data: { subjectId: subject.id, studyLevel: 'SUP', domainName: 'Fixture', title: 'Fixture', targetFilieres: ['MP'], orderIndex: 1 },
  })
  const lesson = await catalog.lesson.create({
    data: { chapterId: chapter.id, title: 'Fixture', contentLatex: '', estimatedDurationMin: 1, orderIndex: 1, editorial: {} },
  })
  const exercise = await catalog.exercise.create({
    data: { ref: randomUUID(), lessonId: lesson.id, difficulty: 1, statementLatex: 'x', solutionLatex: 'x', hintsLatex: [], editorial: {} },
  })

  process.env.CATALOG_URL = await listen('catalog-test', Router().get('/internal/activity-events', catalogActivity).use('/catalog', publishedCourses))
  process.env.EXAM_URL = await listen('exam-test', Router().get('/internal/activity-events', examActivity).use('/exams/study-work', studyWorkRouter))
  const attempt = (requestId: string, resolutionStatus = 'MASTERED', exerciseId = exercise.id) =>
    fetch(`${process.env.CATALOG_URL}/catalog/exercises/${exerciseId}/attempts`, {
      method: 'POST', headers: student, body: JSON.stringify({ requestId, resolutionStatus, usedMode: 'PDF', hintUsed: false }),
    })
  const deposit = (resourceId: string, latex: string, kind = 'td') =>
    fetch(`${process.env.EXAM_URL}/exams/study-work?${new URLSearchParams({ resourceId, kind })}`, {
      method: 'PUT', headers: student, body: JSON.stringify({ latex }),
    })
  const countAttempts = () => catalog.exerciseAttempt.count({ where: { userId, exerciseId: exercise.id } })

  assert.equal((await attempt(randomUUID(), 'MASTERED', randomUUID())).status, 404)
  assert.equal((await attempt(randomUUID(), 'TO_REVIEW')).status, 204)
  assert.equal((await dashboard(userId)).totals.exercisesSolved, 0)

  // Force event insertion to fail after the owner writes the business record.
  await catalog.$executeRaw`ALTER TABLE "student_activity_events" ADD CONSTRAINT "fixture_reject_event" CHECK (false) NOT VALID`
  const requestId = randomUUID()
  try {
    assert.equal((await attempt(requestId)).status, 500)
    assert.equal(await countAttempts(), 1)
    assert.equal((await dashboard(userId)).totals.exercisesSolved, 0)
  } finally {
    await catalog.$executeRaw`ALTER TABLE "student_activity_events" DROP CONSTRAINT "fixture_reject_event"`
  }

  const submissions = await Promise.all([attempt(requestId), attempt(requestId), attempt(randomUUID(), 'WITH_HINT')])
  assert.deepEqual(submissions.map(result => result.status), [204, 204, 204])
  assert.equal((await attempt(requestId)).status, 204)
  assert.equal((await attempt(requestId, 'TO_REVIEW')).status, 409)
  assert.equal(await countAttempts(), 3)
  assert.equal((await dashboard(userId)).totals.exercisesSolved, 1)

  const subjectKey = 'fixture/td'
  assert.equal((await deposit(subjectKey, '')).status, 400)
  await exam.$executeRaw`ALTER TABLE "student_activity_events" ADD CONSTRAINT "fixture_reject_event" CHECK (false) NOT VALID`
  try {
    assert.equal((await deposit(subjectKey, 'x')).status, 500)
    assert.equal(await exam.studyWork.count({ where: { userId } }), 0)
    assert.equal((await dashboard(userId)).totals.copiesSubmitted, 0)
  } finally {
    await exam.$executeRaw`ALTER TABLE "student_activity_events" DROP CONSTRAINT "fixture_reject_event"`
  }

  const deposits = await Promise.all([deposit(subjectKey, 'x'), deposit(subjectKey, 'x'), deposit(subjectKey, 'x + 1')])
  assert.deepEqual(deposits.map(result => result.status), [200, 200, 200])
  assert.equal((await deposit(subjectKey, 'x + 2')).status, 200)
  assert.equal(await exam.studyWork.count({ where: { userId } }), 1)
  assert.equal((await deposit('fixture/course', 'notes', 'cours')).status, 200)
  assert.equal((await deposit('fixture/concours', 'response', 'concours')).status, 200)
  assert.equal((await deposit('fixture/problem', 'proof', 'probleme')).status, 200)
  const scanId = randomUUID()
  // Use persisted OCR job state so this test can exercise confirmation without model files.
  await exam.digitalDocument.create({ data: {
    id: scanId, ownerId: userId, kind: 'OTHER', title: 'Scan', description: '', ephemeralSource: true,
    jobs: { create: { kind: 'PROCESS' } },
  } })
  assert.equal((await dashboard(userId)).totals.copiesSubmitted, 3)
  const blocks = [{ id: randomUUID(), kind: 'EQUATION', page: 1, text: 'x^2' }]
  await exam.$transaction([
    exam.digitalVersion.create({ data: { documentId: scanId, number: 1, kind: 'DRAFT', blocks } }),
    exam.digitalDocument.update({ where: { id: scanId }, data: { latest: 1 } }),
    exam.digitalJob.update({ where: { documentId_kind: { documentId: scanId, kind: 'PROCESS' } }, data: { state: 'SUCCEEDED' } }),
  ])
  const scannedWork = { kind: 'td', resourceId: 'fixture/scanned-td', title: 'TD' } as const
  await Promise.all([confirmScan(userId, scanId, 1, scannedWork), confirmScan(userId, scanId, 1, scannedWork)])
  await assert.rejects(confirmScan(userId, scanId, 1, { ...scannedWork, resourceId: 'other' }), { status: 409 })
  assert.equal((await deposit(scannedWork.resourceId, 'peer edit')).status, 200)
  const summary = await dashboard(userId)
  assert.equal(summary.totals.copiesSubmitted, 4)
  assert.equal(summary.totals.tdSubmitted, 2)
  assert.equal(summary.totals.concoursSubmitted, 1)
  assert.equal(summary.totals.problemsWritten, 1)
  assert.equal(summary.totals.problemsCompleted, 0)
  assert.equal(summary.streak.current, 1)

  const activityUrl = `${process.env.EXAM_URL}/internal/activity-events?userId=${userId}`
  assert.equal((await fetch(activityUrl)).status, 403)
  assert.equal((await fetch(activityUrl, { headers: student })).status, 403)
  const examUrl = process.env.EXAM_URL
  process.env.EXAM_URL = 'http://127.0.0.1:1'
  await assert.rejects(dashboard(userId), { status: 503 })
  process.env.EXAM_URL = examUrl
  assert.deepEqual((await dashboard(userId)).totals, summary.totals)

  console.log('Activity events verified with PostgreSQL: rollback, replay, concurrency, deduplication, permissions, and dashboard recovery.')
} finally {
  for (const server of servers) {
    server.closeAllConnections()
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
  await Promise.all([catalog.$disconnect(), exam.$disconnect(), analytics.$disconnect()])
}
