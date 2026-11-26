# Data model

The feature adds six tables and four enums to the existing exam Prisma schema. Identity and academic resources stay in their current services. The frontend has no database connection.

```mermaid
erDiagram
  DIGITAL_FOLDER o|--o{ DIGITAL_DOCUMENT : contains
  DIGITAL_DOCUMENT o|--o{ DIGITAL_DOCUMENT : source_for
  DIGITAL_DOCUMENT ||--o{ DIGITAL_ORIGINAL : preserves
  DIGITAL_DOCUMENT ||--o{ DIGITAL_PAGE : renders
  DIGITAL_DOCUMENT ||--o{ DIGITAL_VERSION : records
  DIGITAL_DOCUMENT ||--o{ DIGITAL_JOB : queues
```

| Table | Keys and responsibilities |
| --- | --- |
| `digital_folders` | UUID and owner, editable name and description, optional archive timestamp. |
| `digital_documents` | UUID and owner, optional same-owner folder, type, title, description, context references, version pointers and byte counters. An extracted problem records the source document, version and block UUID. |
| `digital_originals` | Document plus ordinal, immutable original bytes, friendly filename, MIME, SHA-256 and byte count. |
| `digital_pages` | Document plus page number, normalized JPEG preview, thumbnail and preview dimensions. The original remains in its own table. |
| `digital_versions` | Document plus version number, immutable block JSON, optional extraction warnings and engine version, creation time and draft, corrected or validated state. |
| `digital_jobs` | One current slot per document and job kind, attempts, lease token and expiry, stage, safe failure text and export artifact bytes. An export records the target version and document title. |

Content maintains absolute source page numbers, stable block IDs, block type, text and optional normalized bounds and confidence. The owner is inherited from the authenticated session. Academic references are opaque IDs from existing pages or optionally student-entered strings. They classify private work and cannot grant access to the underlying catalogue objects.

The exam workspace and its scan relations are included in the [versioned Prisma baseline](../database/DATABASE_BASELINE.md). From `backend/`, apply it to a fresh database with `npm run db:migrate -w exam-submission-service`. For an existing database, follow the baseline adoption procedure.
