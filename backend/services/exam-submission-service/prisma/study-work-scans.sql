ALTER TYPE "StudyWorkKind" ADD VALUE IF NOT EXISTS 'cours';

ALTER TABLE "study_work" ADD COLUMN IF NOT EXISTS "correction" JSONB;

ALTER TABLE "digital_documents"
  ADD COLUMN IF NOT EXISTS "studyWorkKind" "StudyWorkKind",
  ADD COLUMN IF NOT EXISTS "studyWorkResourceId" VARCHAR(500);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM pg_constraint WHERE conrelid = 'digital_documents'::regclass
      AND conname = 'digital_documents_study_work_fkey'
  ) THEN
    ALTER TABLE "digital_documents" ADD CONSTRAINT "digital_documents_study_work_fkey"
      FOREIGN KEY ("ownerId", "studyWorkKind", "studyWorkResourceId")
      REFERENCES "study_work" ("userId", "kind", "resourceId") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "digital_documents_study_work_idx"
  ON "digital_documents" ("ownerId", "studyWorkKind", "studyWorkResourceId");
