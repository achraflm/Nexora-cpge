BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "exam";

-- CreateEnum
CREATE TYPE "ExamKind" AS ENUM ('CNC_ANNALE', 'PROBLEM');

-- CreateEnum
CREATE TYPE "Filiere" AS ENUM ('MP', 'PSI', 'TSI');

-- CreateEnum
CREATE TYPE "Epreuve" AS ENUM ('MATH_1', 'MATH_2', 'PHYS_1', 'PHYS_2', 'SI', 'INFO');

-- CreateEnum
CREATE TYPE "StudyWorkKind" AS ENUM ('td', 'concours', 'probleme', 'cours');

-- CreateEnum
CREATE TYPE "StudyWorkTranscriptionStatus" AS ENUM ('ok', 'partial', 'limited');

-- CreateTable
CREATE TABLE "cnc_exams" (
    "id" UUID NOT NULL,
    "kind" "ExamKind" NOT NULL,
    "year" INTEGER,
    "filiere" "Filiere" NOT NULL,
    "epreuve" "Epreuve" NOT NULL,
    "title" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "statementPdfUrl" TEXT NOT NULL,
    "solutionPdfUrl" TEXT,
    "gradingSchemeUrl" TEXT,
    "juryReportUrl" TEXT,

    CONSTRAINT "cnc_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "examId" UUID NOT NULL,
    "timed" BOOLEAN NOT NULL DEFAULT true,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadlineAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "written_submissions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "examId" UUID NOT NULL,
    "sessionId" UUID,
    "writtenContentLatex" TEXT,
    "uploadedScanUrl" TEXT,
    "selfGrade" DOUBLE PRECISION,
    "personalNotes" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "written_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_work" (
    "userId" UUID NOT NULL,
    "kind" "StudyWorkKind" NOT NULL,
    "resourceId" VARCHAR(500) NOT NULL,
    "title" VARCHAR(240),
    "latex" TEXT NOT NULL,
    "transcriptionStatus" "StudyWorkTranscriptionStatus",
    "photo" BYTEA,
    "photoType" VARCHAR(16),
    "correction" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_work_pkey" PRIMARY KEY ("userId","kind","resourceId")
);

-- CreateIndex
CREATE INDEX "cnc_exams_year_filiere_epreuve_idx" ON "cnc_exams"("year", "filiere", "epreuve");

-- CreateIndex
CREATE INDEX "exam_sessions_userId_idx" ON "exam_sessions"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "written_submissions_sessionId_key" ON "written_submissions"("sessionId");

-- CreateIndex
CREATE INDEX "written_submissions_userId_idx" ON "written_submissions"("userId");

-- CreateIndex
CREATE INDEX "study_work_userId_updatedAt_idx" ON "study_work"("userId", "updatedAt" DESC);

-- AddForeignKey
ALTER TABLE "exam_sessions" ADD CONSTRAINT "exam_sessions_examId_fkey" FOREIGN KEY ("examId") REFERENCES "cnc_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "written_submissions" ADD CONSTRAINT "written_submissions_examId_fkey" FOREIGN KEY ("examId") REFERENCES "cnc_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "written_submissions" ADD CONSTRAINT "written_submissions_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "exam_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
