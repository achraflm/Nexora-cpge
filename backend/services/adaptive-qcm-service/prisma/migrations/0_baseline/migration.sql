BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "qcm";

-- CreateTable
CREATE TABLE "qcm_questions" (
    "id" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "questionLatex" TEXT NOT NULL,
    "difficultyLevel" INTEGER NOT NULL,
    "targetTimeSec" INTEGER NOT NULL,
    "explanationLatex" TEXT NOT NULL,

    CONSTRAINT "qcm_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qcm_choices" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "labelLatex" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "feedback" TEXT,

    CONSTRAINT "qcm_choices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qcm_mastery" (
    "userId" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "masteryScore" DOUBLE PRECISION NOT NULL DEFAULT 50,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "qcm_mastery_pkey" PRIMARY KEY ("userId","chapterId")
);

-- CreateTable
CREATE TABLE "qcm_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "currentDifficulty" INTEGER NOT NULL DEFAULT 2,
    "score" DOUBLE PRECISION,
    "weakLessonsJson" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "qcm_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qcm_answers" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "choiceId" UUID NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "timeSpentSec" INTEGER NOT NULL,
    "masteryAfter" DOUBLE PRECISION NOT NULL,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qcm_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qcm_spaced_repetition" (
    "userId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "step" INTEGER NOT NULL DEFAULT 0,
    "intervalDays" INTEGER NOT NULL,
    "easeFactor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "nextReviewDate" DATE NOT NULL,

    CONSTRAINT "qcm_spaced_repetition_pkey" PRIMARY KEY ("userId","questionId")
);

-- CreateIndex
CREATE INDEX "qcm_questions_chapterId_difficultyLevel_idx" ON "qcm_questions"("chapterId", "difficultyLevel");

-- CreateIndex
CREATE INDEX "qcm_sessions_userId_idx" ON "qcm_sessions"("userId");

-- CreateIndex
CREATE INDEX "qcm_spaced_repetition_userId_nextReviewDate_idx" ON "qcm_spaced_repetition"("userId", "nextReviewDate");

-- AddForeignKey
ALTER TABLE "qcm_choices" ADD CONSTRAINT "qcm_choices_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "qcm_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qcm_answers" ADD CONSTRAINT "qcm_answers_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "qcm_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qcm_answers" ADD CONSTRAINT "qcm_answers_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "qcm_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
