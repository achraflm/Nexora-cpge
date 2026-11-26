# REST API Endpoints Reference

## 1. Authentication & Users (`auth-user-service`, `/api/auth` & `/api/users`)

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/auth/register` | Public | Register a new student (`MP`/`PSI`/`TSI`, `SUP`/`SPE`). |
| `POST` | `/api/auth/login` | Public | Authenticate with email + password; issues access & refresh tokens. |
| `POST` | `/api/auth/refresh` | Public | Rotate refresh token and issue a fresh access token. |
| `POST` | `/api/auth/logout` | Public | Revoke current refresh token. |
| `GET` | `/api/users/me` | `STUDENT`/`ADMIN` | Fetch current authenticated profile. |
| `PATCH` | `/api/users/me` | `STUDENT`/`ADMIN` | Update profile metadata. |
| `PATCH` | `/api/users/me/password` | `STUDENT`/`ADMIN` | Change password (verifies current password). |
| `PATCH` | `/api/users/me/deactivate` | `STUDENT` | Deactivate own student account. |
| `GET/POST` | `/api/users` | `ADMIN` | List or create user accounts. |
| `GET/PATCH` | `/api/users/:id` | `ADMIN` | Inspect or edit a user account. |
| `PATCH` | `/api/users/:id/status` | `ADMIN` | Activate or suspend a user account. |

## 2. Digital Document Workspace (`exam-submission-service`, `/api/exams/workspace`)

| Method | Path | Auth | Description |
| :---: | :--- | :---: | :--- |
| `GET/POST` | `/api/exams/workspace/folders` | `STUDENT` | List or create private folders. |
| `GET/PATCH/DELETE` | `/api/exams/workspace/folders/:id` | `STUDENT` | Read, rename/archive, or delete a folder. |
| `GET/POST` | `/api/exams/workspace/documents` | `STUDENT` | List or create a digital document metadata record. |
| `GET/PATCH` | `/api/exams/workspace/documents/:id` | `STUDENT` | Fetch document details (pages, jobs, latest version) or update metadata. |
| `PUT` | `/api/exams/workspace/documents/:id/source` | `STUDENT` | Upload PDF or ordered photo batch (`multipart/form-data`, max 25 MB). |
| `GET` | `/api/exams/workspace/documents/:id/source/:order` | `STUDENT` | Download verified original source file. |
| `GET` | `/api/exams/workspace/documents/:id/pages/:page` | `STUDENT` | Retrieve rendered JPEG page preview or thumbnail (`?thumb=1`). |
| `POST` | `/api/exams/workspace/documents/:id/processing` | `STUDENT` | Start (`provider: "cv"`), retry, or cancel a background `PROCESS` job. |
| `PUT/POST/DELETE` | `/api/exams/workspace/documents/:id/scan` | `STUDENT` | Upload ephemeral scan, confirm/rerun draft, or cancel unconfirmed scan. |
| `GET` | `/api/exams/workspace/documents/:id/versions/:number` | `STUDENT` | Fetch a specific document version (`DRAFT`/`CORRECTED`/`VALIDATED`). |
| `POST` | `/api/exams/workspace/documents/:id/versions` | `STUDENT` | Save manual corrections or validate a version (`validate: true`, `reviewed: true`). |
| `POST` | `/api/exams/workspace/documents/:id/problems` | `STUDENT` | Extract a `PROBLEM` block range into a standalone document. |
| `POST/GET` | `/api/exams/workspace/documents/:id/exports[/:format]` | `STUDENT` | Queue or download `PDF`, `LATEX` (ZIP), or `HTML` exports. |
| `GET` | `/api/exams/workspace/recognition` | `STUDENT` | Inspect local Nexora Next Vision engine availability. |

## 3. Study Work (`exam-submission-service`, `/api/exams/study-work`)
- `GET /api/exams/study-work` — Fetch student's written LaTeX/scan copy for a course/TD/concours resource.
- `PUT /api/exams/study-work` — Upsert student copy with optional photo (`multipart/form-data`, max 16 MB).
- `GET /api/exams/study-work/photo` — Stream stored photo attachment.

## 4. Catalog, Classical Library, Analytics, Contact & QCM
- **Catalog (`/api/catalog/*`)**: Published resources (`GET /catalog/resources`), chapter materials, external resources, classical CPGE problem library (`GET /catalog/classical-problems`, progress & reviews).
- **Analytics (`/api/analytics/*`)**: Dashboard summary, daily activity recording, streak & record status.
- **Contact (`/api/contact/*`)**: Ticket listing/creation, threaded messages, notifications.
- **QCM (`/api/qcm/*`)**: Adaptive QCM core engine (session endpoints partially scaffolded; see [Technical Debt](../reports/technical-debt.md)).
