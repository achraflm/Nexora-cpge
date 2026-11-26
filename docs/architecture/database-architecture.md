# Database Architecture

## 1. Multi-Schema PostgreSQL 16 Design

Nexora runs a single **PostgreSQL 16** server (`127.0.0.1:5434`, database `nexora`) partitioned into **six isolated logical schemas**, one per domain microservice:

| Service | Environment Variable | PostgreSQL Schema | Primary Models |
| :--- | :--- | :---: | :--- |
| `auth-user-service` | `AUTH_DATABASE_URL` | `auth` | `User`, `Student`, `Administrator`, `RefreshToken` |
| `catalog-course-service` | `CATALOG_DATABASE_URL` | `catalog` | `Subject`, `Chapter`, `Lesson`, `Exercise`, `ExerciseAttempt`, `EducationalResource`, `ChapterMaterial`, `ExternalResource`, `ClassicProblem`, `ClassicProgress`, `ClassicReview`, `ReferenceBook` |
| `exam-submission-service` | `EXAM_DATABASE_URL` | `exam` | `CncExam`, `ExamSession`, `WrittenSubmission`, `StudyWork`, `DigitalFolder`, `DigitalDocument`, `DigitalOriginal`, `DigitalPage`, `DigitalVersion`, `DigitalJob` |
| `analytics-streak-service` | `ANALYTICS_DATABASE_URL` | `analytics` | `UserStreak`, `DailyActivityLog`, `RecentDocument`, `ActivityReceipt` |
| `admin-contact-service` | `CONTACT_DATABASE_URL` | `contact` | `ContactTicket`, `ContactMessage`, `Notification` |
| `adaptive-qcm-service` | `QCM_DATABASE_URL` | `qcm` | `QcmQuestion`, `QcmChoice`, `QcmMastery`, `QcmSession`, `QcmAnswer`, `QcmSpacedRepetition` |

## 2. Schema Isolation Rules

1. **Independent Prisma Clients**: Each service compiles its own generated Prisma client into `src/generated/prisma/` (gitignored) from its local `prisma/schema.prisma`.
2. **No Cross-Schema Foreign Keys**: Cross-service references (such as `ownerId` / `userId`) are stored as UUID values (`@db.Uuid`) validated via the Gateway's signed `x-user-id` header rather than cross-schema foreign keys, allowing any service to be deployed on a separate PostgreSQL instance in production without schema refactoring.
3. **Binary Asset Storage in `exam` Schema**:
   - `DigitalOriginal.bytes` stores verified original PDFs/photos (up to 16 MB per file, 24 MB per document).
   - `DigitalPage.preview` and `thumbnail` store ordered JPEG page renders.
   - `DigitalJob.artifact` caches generated PDF, LaTeX ZIP, or offline HTML exports.
   - Strict per-user byte quotas are enforced transactionally via `sourceBytes`, `pageBytes`, and `exportBytes`.
