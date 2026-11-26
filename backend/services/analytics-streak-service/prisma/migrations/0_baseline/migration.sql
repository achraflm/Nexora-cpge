BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "analytics";

-- CreateEnum
CREATE TYPE "SubjectCode" AS ENUM ('MATH', 'PHYS', 'SI', 'INFO', 'LANG');

-- CreateEnum
CREATE TYPE "DocumentSection" AS ENUM ('cours', 'ressources', 'annales', 'problemes');

-- CreateEnum
CREATE TYPE "DocumentPart" AS ENUM ('course', 'td', 'statement', 'correction');

-- CreateTable
CREATE TABLE "user_streaks" (
    "userId" UUID NOT NULL,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "longestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastActiveDate" DATE,
    "freezeTokens" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "user_streaks_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "daily_activity_logs" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "activityDate" DATE NOT NULL,
    "subjectCode" "SubjectCode" NOT NULL,
    "lessonsRead" INTEGER NOT NULL DEFAULT 0,
    "exercisesSolved" INTEGER NOT NULL DEFAULT 0,
    "problemsWritten" INTEGER NOT NULL DEFAULT 0,
    "qcmCompleted" INTEGER NOT NULL DEFAULT 0,
    "studyMinutes" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "daily_activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recent_documents" (
    "userId" UUID NOT NULL,
    "section" "DocumentSection" NOT NULL,
    "documentId" TEXT NOT NULL,
    "part" "DocumentPart" NOT NULL,
    "title" TEXT NOT NULL,
    "subjectCode" "SubjectCode" NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recent_documents_pkey" PRIMARY KEY ("userId","section","documentId","part")
);

-- CreateTable
CREATE TABLE "activity_receipts" (
    "userId" UUID NOT NULL,
    "key" TEXT NOT NULL,

    CONSTRAINT "activity_receipts_pkey" PRIMARY KEY ("userId","key")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_activity_logs_userId_activityDate_subjectCode_key" ON "daily_activity_logs"("userId", "activityDate", "subjectCode");

-- CreateIndex
CREATE INDEX "recent_documents_userId_openedAt_idx" ON "recent_documents"("userId", "openedAt" DESC);

COMMIT;
