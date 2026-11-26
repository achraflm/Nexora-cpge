BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "contact";

-- CreateEnum
CREATE TYPE "TicketCategory" AS ENUM ('ERRATUM', 'PEDAGOGICAL_QUESTION', 'TECHNICAL_ISSUE', 'BOOK_SUGGESTION');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- CreateEnum
CREATE TYPE "ContactRole" AS ENUM ('STUDENT', 'ADMIN');

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "category" "TicketCategory" NOT NULL,
    "targetEntityRef" TEXT,
    "messageBody" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Demande de contact',
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "adminReply" TEXT,
    "repliedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_thread_messages" (
    "id" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "senderRole" "ContactRole" NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "contact_thread_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "ticketId" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_messages_userId_idx" ON "contact_messages"("userId");

-- CreateIndex
CREATE INDEX "contact_messages_status_idx" ON "contact_messages"("status");

-- CreateIndex
CREATE INDEX "contact_thread_messages_ticketId_createdAt_id_idx" ON "contact_thread_messages"("ticketId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_idx" ON "notifications"("userId", "readAt");

-- AddForeignKey
ALTER TABLE "contact_thread_messages" ADD CONSTRAINT "contact_thread_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "contact_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "contact_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
