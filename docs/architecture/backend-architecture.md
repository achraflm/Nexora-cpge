# Backend Architecture

## 1. Monorepo Workspace Layout

The backend (`backend/`) is an npm workspaces monorepo running Express 5 with TypeScript (executed via `tsx`) and Prisma 6:

| Workspace | Port | Schema | Ownership & Responsibilities |
| :--- | :---: | :---: | :--- |
| **`gateway`** | `4000` | — | Single HTTP entry point, CORS, global & auth rate limiting, JWT verification, header propagation, reverse proxy, and [Gateway health endpoints](GATEWAY_HEALTH.md). |
| **`packages/common`** | — | — | Shared `@cnc/common` package: centralized `backend/.env` loader (`env.ts`), `createServiceApp`, `requireUser`, `internalSecret` middleware, `HttpError`, `errorHandler`. |
| **`auth-user-service`** | `4001` | `auth` | Registration (`MP`/`PSI`/`TSI`, `SUP`/`SPE`), bcrypt password hashing, JWT issuance & refresh-token rotation, self-profile, admin account management. |
| **`catalog-course-service`** | `4002` | `catalog` | CPGE subjects/chapters/lessons/exercises, external resource ingestion, LibreOffice/Pandoc conversion, chapter materials, classical CPGE problem library & progress. |
| **`exam-submission-service`** | `4003` | `exam` | **Digital Document Workspace** (`folders`, `documents`, `originals`, `pages`, `versions`, `jobs`), **StudyWork** copies, background worker (`src/workspace/worker.ts`), Nexora Next Vision bridge (`cv-scan.ts`), Docker export processor (`processor.ts`). |
| **`analytics-streak-service`** | `4004` | `analytics` | Student dashboard summary, daily activity counters by subject, recent documents, Africa/Casablanca (`UTC+1`) streak calculation and record tracking. |
| **`admin-contact-service`** | `4005` | `contact` | Student support tickets, errata reporting, threaded messages, and internal notifications. |
| **`adaptive-qcm-service`** | `4006` | `qcm` | Project 15 adaptive difficulty scoring (`phi`, mastery index `[0, 100]`) and spaced-repetition scheduler (`J+1 -> J+3 -> J+7 -> J+21`). |

## 2. Internal Service Boundaries

Every domain service follows a clean layered structure:
- **`src/index.ts`**: Express router composition and service bootstrap via `createServiceApp` / `startService`.
- **`src/*.routes.ts` / `src/workspace/routes.ts`**: HTTP request parsing, Zod input validation, binary size/MIME enforcement, and HTTP status mapping.
- **`src/*.service.ts` / `src/workspace/service.ts`**: Business logic, owner-scoped authorization, transactional invariants, and quota checks (`checkAssetQuota`, `lockOwner`).
- **`src/workspace/jobs.ts` & `worker.ts`**: Asynchronous PostgreSQL job queue with atomic `updateManyAndReturn` leasing (`leaseDuration = 125s`, `maxAttempts = 5`) and stale-lease recovery.
- **`src/workspace/cv-scan.ts` & `processor.ts`**: Process bridges to `backend/document-processor/cv_scan.py` (ONNX CV) and the Dockerized `nexora-documents` Node/XeLaTeX container.

## 3. Concurrency & Data Integrity Guarantees

- **Per-Owner Advisory Locking**: `lockOwner(tx, ownerId)` serializes quota-sensitive uploads and version increments per user inside PostgreSQL transactions.
- **Idempotent Job Leasing**: `claimJob()` atomically assigns a UUID `token` and `leasedUntil` timestamp; `matchesJob(id, token)` guarantees an expired worker can never overwrite a newer worker's result.
- **Strict Input Validation**: All JSON payloads are validated with `z.strictObject(...)`, rejecting unknown properties, null bytes, out-of-bounds crops, and duplicate block IDs.
