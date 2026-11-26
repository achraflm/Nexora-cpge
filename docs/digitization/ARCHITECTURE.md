# Architecture and implementation plan

The workspace belongs to `exam-submission-service`, beside personal written work. A separate process from the same workspace claims PostgreSQL jobs. Expensive parsing, rasterization and PDF compilation run in an isolated container. The first implementation uses bounded PostgreSQL binary assets to keep job completion and artifact publication atomic.

```mermaid
flowchart TD
  UI["Next workspace and reader"] --> Proxy["Next session proxy"]
  Proxy --> Gateway["Express gateway"]
  Gateway --> Domain["Exam workspace API"]
  Domain --> DB["Private exam schema"]
  Worker["Exam worker process"] --> DB
  Worker --> Runtime["Isolated processor"]
```

| Increment | Source area | Verification |
| --- | --- | --- |
| Folders and metadata | Exam Prisma models and workspace service, shared contracts | Validate inputs and schema, test ownership at the service and HTTP boundaries. |
| Secure upload and jobs | Workspace upload boundary, job queue and worker | Cover MIME, signatures, limits, ordering, cancellation, retries and lease replacement. |
| Processing | Isolated processor package | Compare text extraction and regions on real repository PDFs. Keep pretrained OCR candidates outside the default pipeline until evaluated. |
| Review and reading | Next document route, review form, reader and context links | Verify status, page ordering, original comparison, corrections, rendering, version conflicts and private navigation. |
| Figures and exports | Processor crops and export adapters | Verify coordinate bounds, real crop pixels, ZIP contents, HTML escaping and PDF compilation isolation. |

The visual direction uses the platform's existing surface and text tokens with a single indigo accent. The workspace uses the platform's sans-serif body text and a document-style reading column. Original and transcription sit side by side on wide screens and stack in reading order on smaller screens.

## HTTP contract

The browser calls `/api/digital-workspace/*`. Next verifies the cookie and routes writes only from the configured origin. The gateway uses the existing `/api/exams` namespace. The service routes below are relative to `/api/exams/workspace` and require a signed-in student.

| Method and path | Contract |
| --- | --- |
| GET, POST `/folders` | Filter by archive state or create a named folder. |
| PATCH `/folders/:id` | Rename, change description or archive and restore. |
| GET, POST `/documents` | Search and filter owner documents, or create metadata. |
| GET, PATCH `/documents/:id` | Return summaries, version headers and job states, or update metadata and move the document. |
| PUT `/documents/:id/source` | Bounded multipart with ordered files. Saves originals and queues processing atomically. |
| GET `/documents/:id/source/:order` and `/pages/:page` under the document | Authorized original download and normalized JPEG preview. |
| POST `/documents/:id/processing` | Retry a failed or cancelled job, or cancel a queued or running job. |
| GET `/documents/:id/versions/:number`, POST `/documents/:id/versions` | Read an immutable version or append a corrected or validated version with the expected version number. |
| POST `/documents/:id/problems` | Extract a selected problem from a validated concours version. |
| POST `/documents/:id/exports`, GET `/documents/:id/exports/:format` | Queue a versioned export or download the finished artifact. |

Malformed input returns 400, oversized input 413, unsupported files 415, unavailable or foreign objects 404, and stale revisions or disallowed transitions 409.
