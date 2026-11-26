BEGIN;

CREATE TYPE "StudentActivityType" AS ENUM ('TD_SUBMITTED', 'CONCOURS_SUBMITTED', 'PROBLEM_SUBMITTED');
CREATE TABLE "student_activity_events" (
    "userId" UUID NOT NULL,
    "type" "StudentActivityType" NOT NULL,
    "resourceId" VARCHAR(500) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "student_activity_events_pkey" PRIMARY KEY ("userId", "type", "resourceId")
);

INSERT INTO "student_activity_events" ("userId", "type", "resourceId", "occurredAt")
SELECT w."userId", (CASE w.kind WHEN 'td' THEN 'TD_SUBMITTED' WHEN 'concours' THEN 'CONCOURS_SUBMITTED'
    WHEN 'probleme' THEN 'PROBLEM_SUBMITTED' END)::"StudentActivityType", w."resourceId", w."updatedAt"
FROM "study_work" w
WHERE w.kind IN ('td', 'concours', 'probleme') AND (btrim(w.latex) <> '' OR w.photo IS NOT NULL OR EXISTS (
    SELECT 1 FROM "digital_documents" d
    WHERE d."ownerId" = w."userId" AND d."studyWorkKind" = w.kind AND d."studyWorkResourceId" = w."resourceId"
      AND d.validated IS NOT NULL
));

COMMIT;
