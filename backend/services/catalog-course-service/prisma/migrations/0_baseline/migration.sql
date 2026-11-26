BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "catalog";

-- CreateEnum
CREATE TYPE "SubjectCode" AS ENUM ('MATH', 'PHYS', 'SI', 'INFO', 'CHEM');

-- CreateEnum
CREATE TYPE "StudyLevel" AS ENUM ('SUP', 'SPE');

-- CreateEnum
CREATE TYPE "ExternalResourceType" AS ENUM ('COURSE', 'TD');

-- CreateEnum
CREATE TYPE "BookLevel" AS ENUM ('SUP', 'SPE', 'BOTH');

-- CreateEnum
CREATE TYPE "ExerciseMode" AS ENUM ('PDF', 'BIBMATH');

-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('MASTERED', 'WITH_HINT', 'TO_REVIEW');

-- CreateEnum
CREATE TYPE "ResourceTrack" AS ENUM ('MPSI', 'MP');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ConversionStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "ChapterMaterialFormat" AS ENUM ('LATEX', 'PDF');

-- CreateTable
CREATE TABLE "external_resources" (
    "id" UUID NOT NULL,
    "subject" "SubjectCode" NOT NULL,
    "level" "StudyLevel" NOT NULL,
    "type" "ExternalResourceType" NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceName" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "localPdfUrl" TEXT,
    "pdfSourceUrl" TEXT,
    "downloadStatus" TEXT NOT NULL DEFAULT 'unavailable',

    CONSTRAINT "external_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" SERIAL NOT NULL,
    "code" "SubjectCode" NOT NULL,
    "name" TEXT NOT NULL,
    "coeffMP" DOUBLE PRECISION NOT NULL,
    "coeffPSI" DOUBLE PRECISION NOT NULL,
    "coeffTSI" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "educational_resources" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(4000) NOT NULL DEFAULT '',
    "track" "ResourceTrack" NOT NULL,
    "level" "StudyLevel" NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "type" "ExternalResourceType" NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "allowDownload" BOOLEAN NOT NULL DEFAULT true,
    "importedBy" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "originalName" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "companions" JSONB NOT NULL DEFAULT '[]',
    "sourceHash" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "conversion" "ConversionStatus" NOT NULL DEFAULT 'PENDING',
    "conversionError" TEXT,
    "convertedAt" TIMESTAMP(3),
    "outputKey" TEXT,

    CONSTRAINT "educational_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chapter_materials" (
    "id" UUID NOT NULL,
    "subject" "SubjectCode" NOT NULL,
    "level" "StudyLevel" NOT NULL,
    "chapterTitle" TEXT NOT NULL,
    "type" "ExternalResourceType" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "format" "ChapterMaterialFormat" NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "latex" TEXT,
    "pdf" BYTEA,
    "fileName" VARCHAR(200),
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chapter_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chapters" (
    "id" UUID NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "studyLevel" "StudyLevel" NOT NULL,
    "domainName" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "targetFilieres" TEXT[],
    "orderIndex" INTEGER NOT NULL,

    CONSTRAINT "chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classic_problems" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "chapterId" UUID,
    "level" "StudyLevel" NOT NULL,
    "tracks" TEXT[] NOT NULL,
    "chapterLabel" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "problemType" TEXT NOT NULL,
    "correctionStatus" TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "state" TEXT NOT NULL DEFAULT 'DISCOVERED',
    "metadata" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "classic_problems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classic_progress" (
    "problemId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "favorite" BOOLEAN NOT NULL DEFAULT false,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT NOT NULL DEFAULT '',
    "bookmarks" JSONB NOT NULL DEFAULT '[]',
    "lastAttemptedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "masteredAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "classic_progress_pkey" PRIMARY KEY ("problemId","userId")
);

-- CreateTable
CREATE TABLE "classic_reviews" (
    "id" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "fromState" TEXT NOT NULL,
    "toState" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classic_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "contentLatex" TEXT NOT NULL,
    "coursePdfUrl" TEXT,
    "summarySheetUrl" TEXT,
    "estimatedDurationMin" INTEGER NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "editorial" JSONB,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercises" (
    "id" UUID NOT NULL,
    "ref" TEXT NOT NULL,
    "lessonId" UUID NOT NULL,
    "annaleSource" TEXT,
    "difficulty" INTEGER NOT NULL,
    "statementLatex" TEXT NOT NULL,
    "hintsLatex" TEXT[],
    "solutionLatex" TEXT NOT NULL,
    "statementPdfUrl" TEXT,
    "corrPdfUrl" TEXT,
    "editorial" JSONB,

    CONSTRAINT "exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_attempts" (
    "id" UUID NOT NULL,
    "exerciseId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "usedMode" "ExerciseMode" NOT NULL,
    "hintUsed" BOOLEAN NOT NULL DEFAULT false,
    "resolutionStatus" "ResolutionStatus" NOT NULL,
    "timeSpentSec" INTEGER NOT NULL,
    "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reference_books" (
    "id" UUID NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT NOT NULL,
    "edition" TEXT,
    "targetFilieres" TEXT[],
    "studyLevel" "BookLevel" NOT NULL,
    "summaryAndAdvice" TEXT NOT NULL,
    "resourcePdfUrl" TEXT,

    CONSTRAINT "reference_books_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "external_resources_sourceUrl_key" ON "external_resources"("sourceUrl");

-- CreateIndex
CREATE INDEX "external_resources_subject_level_type_idx" ON "external_resources"("subject", "level", "type");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_code_key" ON "subjects"("code");

-- CreateIndex
CREATE UNIQUE INDEX "educational_resources_storageKey_key" ON "educational_resources"("storageKey");

-- CreateIndex
CREATE INDEX "educational_resources_status_track_subjectId_type_createdAt_idx" ON "educational_resources"("status", "track", "subjectId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "chapter_materials_status_subject_level_chapterTitle_idx" ON "chapter_materials"("status", "subject", "level", "chapterTitle");

-- CreateIndex
CREATE INDEX "chapters_subjectId_studyLevel_idx" ON "chapters"("subjectId", "studyLevel");

-- CreateIndex
CREATE INDEX "classic_problems_state_subjectId_level_idx" ON "classic_problems"("state", "subjectId", "level");

-- CreateIndex
CREATE INDEX "classic_progress_userId_updatedAt_idx" ON "classic_progress"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "classic_reviews_problemId_createdAt_idx" ON "classic_reviews"("problemId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "exercises_ref_key" ON "exercises"("ref");

-- CreateIndex
CREATE INDEX "exercise_attempts_userId_idx" ON "exercise_attempts"("userId");

-- AddForeignKey
ALTER TABLE "educational_resources" ADD CONSTRAINT "educational_resources_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classic_problems" ADD CONSTRAINT "classic_problems_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classic_problems" ADD CONSTRAINT "classic_problems_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classic_progress" ADD CONSTRAINT "classic_progress_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "classic_problems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classic_reviews" ADD CONSTRAINT "classic_reviews_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "classic_problems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_attempts" ADD CONSTRAINT "exercise_attempts_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reference_books" ADD CONSTRAINT "reference_books_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma does not model this PostgreSQL CHECK constraint.
ALTER TABLE "educational_resources"
    ADD CONSTRAINT "educational_resources_track_level_check"
    CHECK (("track" = 'MPSI' AND "level" = 'SUP') OR ("track" = 'MP' AND "level" = 'SPE'));

COMMIT;
