BEGIN;

ALTER TABLE "exercise_attempts" ADD COLUMN "requestId" UUID;
CREATE UNIQUE INDEX "exercise_attempts_userId_exerciseId_requestId_key"
    ON "exercise_attempts" ("userId", "exerciseId", "requestId");

CREATE TYPE "StudentActivityType" AS ENUM ('EXERCISE_RESOLVED', 'PROBLEM_COMPLETED');
CREATE TABLE "student_activity_events" (
    "userId" UUID NOT NULL,
    "type" "StudentActivityType" NOT NULL,
    "resourceId" UUID NOT NULL,
    "subjectCode" "SubjectCode" NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_activity_events_pkey" PRIMARY KEY ("userId", "type", "resourceId")
);

INSERT INTO "student_activity_events" ("userId", "type", "resourceId", "subjectCode", "occurredAt")
SELECT DISTINCT ON (a."userId", a."exerciseId") a."userId", 'EXERCISE_RESOLVED', a."exerciseId", s.code,
    a."attemptedAt"
FROM "exercise_attempts" a
JOIN "exercises" e ON e.id = a."exerciseId"
JOIN "lessons" l ON l.id = e."lessonId"
JOIN "chapters" c ON c.id = l."chapterId"
JOIN "subjects" s ON s.id = c."subjectId"
WHERE a."resolutionStatus" IN ('MASTERED', 'WITH_HINT')
ORDER BY a."userId", a."exerciseId", a."attemptedAt", a.id;

INSERT INTO "student_activity_events" ("userId", "type", "resourceId", "subjectCode", "occurredAt")
SELECT p."userId", 'PROBLEM_COMPLETED', p."problemId", s.code, evidence.instant
FROM "classic_progress" p
JOIN "classic_problems" problem ON problem.id = p."problemId"
JOIN "subjects" s ON s.id = problem."subjectId"
CROSS JOIN LATERAL (SELECT COALESCE(LEAST(p."completedAt", p."masteredAt"), p."updatedAt") AS instant) evidence
WHERE p."completedAt" IS NOT NULL OR p."masteredAt" IS NOT NULL OR p.status IN ('STATEMENT_COMPLETED', 'MASTERED');

COMMIT;
