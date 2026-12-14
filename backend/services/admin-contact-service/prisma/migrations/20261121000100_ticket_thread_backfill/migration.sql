-- Keep historical ticket text and replies visible after adoption of the thread model.
BEGIN;

INSERT INTO "contact_thread_messages" (id, "ticketId", "senderId", "senderRole", content, "createdAt", "readAt")
SELECT id, id, "userId", 'STUDENT', "messageBody", "createdAt", "updatedAt"
FROM "contact_messages" AS legacy
WHERE NOT EXISTS (
  SELECT 1 FROM "contact_thread_messages" AS thread
  WHERE thread."ticketId" = legacy.id AND thread."senderRole" = 'STUDENT'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO "contact_thread_messages" (id, "ticketId", "senderId", "senderRole", content, "createdAt", "readAt")
SELECT md5(id::text || ':legacy-reply')::uuid, id, "repliedBy", 'ADMIN', "adminReply", "updatedAt", "updatedAt"
FROM "contact_messages"
WHERE "repliedBy" IS NOT NULL AND "adminReply" IS NOT NULL
ON CONFLICT (id) DO NOTHING;

COMMIT;
