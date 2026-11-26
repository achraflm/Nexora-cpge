ALTER TABLE "digital_documents"
  ADD COLUMN IF NOT EXISTS "ephemeralSource" BOOLEAN NOT NULL DEFAULT false;
