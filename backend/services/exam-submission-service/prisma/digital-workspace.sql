-- CreateEnum
CREATE TYPE "DigitalDocumentKind" AS ENUM ('COURSE', 'TD_SUBMISSION', 'CONCOURS', 'PROBLEM');

-- CreateEnum
CREATE TYPE "DigitalVersionKind" AS ENUM ('DRAFT', 'CORRECTED', 'VALIDATED');

-- CreateEnum
CREATE TYPE "DigitalJobKind" AS ENUM ('PROCESS', 'PDF', 'LATEX', 'HTML');

-- CreateEnum
CREATE TYPE "DigitalJobState" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateTable
CREATE TABLE "digital_folders" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "digital_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "digital_documents" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "folderId" UUID,
    "sourceId" UUID,
    "sourceVersion" INTEGER,
    "sourceBlockId" UUID,
    "kind" "DigitalDocumentKind" NOT NULL,
    "title" VARCHAR(240) NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "subject" VARCHAR(8),
    "level" VARCHAR(3),
    "courseRef" VARCHAR(500),
    "tdRef" VARCHAR(500),
    "concoursRef" VARCHAR(500),
    "problemRef" VARCHAR(500),
    "latest" INTEGER NOT NULL DEFAULT 0,
    "validated" INTEGER,
    "sourceBytes" INTEGER NOT NULL DEFAULT 0,
    "pageBytes" INTEGER NOT NULL DEFAULT 0,
    "exportBytes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "digital_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "digital_originals" (
    "documentId" UUID NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "mime" VARCHAR(32) NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "digital_originals_pkey" PRIMARY KEY ("documentId","ordinal")
);

-- CreateTable
CREATE TABLE "digital_pages" (
    "documentId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "preview" BYTEA NOT NULL,
    "thumbnail" BYTEA NOT NULL,

    CONSTRAINT "digital_pages_pkey" PRIMARY KEY ("documentId","number")
);

-- CreateTable
CREATE TABLE "digital_versions" (
    "documentId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "kind" "DigitalVersionKind" NOT NULL,
    "blocks" JSONB NOT NULL,
    "warnings" JSONB,
    "engine" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "digital_versions_pkey" PRIMARY KEY ("documentId","number")
);

-- CreateTable
CREATE TABLE "digital_jobs" (
    "id" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "kind" "DigitalJobKind" NOT NULL,
    "state" "DigitalJobState" NOT NULL DEFAULT 'QUEUED',
    "attempt" INTEGER NOT NULL DEFAULT 0,
    "target" INTEGER,
    "targetTitle" VARCHAR(240),
    "recognizer" VARCHAR(24),
    "stage" VARCHAR(80),
    "error" VARCHAR(240),
    "token" UUID,
    "leasedUntil" TIMESTAMP(3),
    "artifact" BYTEA,
    "size" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "digital_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "digital_folders_ownerId_archivedAt_idx" ON "digital_folders"("ownerId", "archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "digital_folders_ownerId_id_key" ON "digital_folders"("ownerId", "id");

-- CreateIndex
CREATE INDEX "digital_documents_ownerId_updatedAt_idx" ON "digital_documents"("ownerId", "updatedAt");

-- CreateIndex
CREATE INDEX "digital_documents_ownerId_folderId_idx" ON "digital_documents"("ownerId", "folderId");

-- CreateIndex
CREATE INDEX "digital_documents_ownerId_sourceId_idx" ON "digital_documents"("ownerId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "digital_documents_ownerId_id_key" ON "digital_documents"("ownerId", "id");

-- CreateIndex
CREATE INDEX "digital_jobs_state_createdAt_idx" ON "digital_jobs"("state", "createdAt");

-- CreateIndex
CREATE INDEX "digital_jobs_state_leasedUntil_idx" ON "digital_jobs"("state", "leasedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "digital_jobs_documentId_kind_key" ON "digital_jobs"("documentId", "kind");

-- AddForeignKey
ALTER TABLE "digital_documents" ADD CONSTRAINT "digital_documents_ownerId_folderId_fkey" FOREIGN KEY ("ownerId", "folderId") REFERENCES "digital_folders"("ownerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_documents" ADD CONSTRAINT "digital_documents_ownerId_sourceId_fkey" FOREIGN KEY ("ownerId", "sourceId") REFERENCES "digital_documents"("ownerId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_originals" ADD CONSTRAINT "digital_originals_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "digital_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_pages" ADD CONSTRAINT "digital_pages_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "digital_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_versions" ADD CONSTRAINT "digital_versions_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "digital_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digital_jobs" ADD CONSTRAINT "digital_jobs_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "digital_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

