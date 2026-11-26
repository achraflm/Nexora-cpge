# Database Schema Reference

All six Prisma 6 schemas live inside `backend/services/<service>/prisma/schema.prisma` and map to isolated PostgreSQL 16 logical schemas.

## 1. `auth` Schema (`auth-user-service`)
- **`User`**: Core identity (`id`, `email` unique, `passwordHash`, `role`: `STUDENT | ADMIN`, `isActive`, timestamps).
- **`Student`**: 1:1 profile (`userId`, `filiere`: `MP | PSI | TSI`, `studyYear`: `SUP | SPE`, school/city metadata).
- **`Administrator`**: 1:1 admin profile (`userId`, `permissions`).
- **`RefreshToken`**: Hashed rotating refresh tokens (`tokenHash`, `expiresAt`, `revokedAt`).

## 2. `catalog` Schema (`catalog-course-service`)
- **`Subject` / `Chapter` / `Lesson` / `Exercise` / `ExerciseAttempt`**: Hierarchical CPGE curriculum and exercise attempts.
- **`EducationalResource`**: Admin-uploaded course/TD files with `PublicationStatus` and `ConversionStatus`.
- **`ChapterMaterial`**: Published PDF/LaTeX/HTML materials per chapter (`ChapterMaterialFormat`).
- **`ExternalResource`**: Curated external educational references (`ExternalResourceType`).
- **`ClassicProblem` / `ClassicProgress` / `ClassicReview`**: Curated classical CPGE problems with student progress tracking and editorial reviews.
- **`ReferenceBook`**: Recommended CPGE textbooks (`BookLevel`).

## 3. `exam` Schema (`exam-submission-service`)
- **`DigitalFolder`**: Private student folders (`ownerId`, `name`, `description`, `archivedAt`).
- **`DigitalDocument`**: Digitized document record (`kind`: `COURSE | TD_SUBMISSION | CONCOURS | PROBLEM | OTHER`, `title`, `subject`, `level`, `latest`, `validated`, `ephemeralSource`, byte quota counters `sourceBytes`, `pageBytes`, `exportBytes`).
- **`DigitalOriginal`**: Uploaded PDF or photo bytes (`ordinal`, `name`, `mime`, `size`, `sha256`, `bytes`).
- **`DigitalPage`**: Ordered JPEG page previews and thumbnails (`number`, `width`, `height`, `preview`, `thumbnail`).
- **`DigitalVersion`**: Immutable transcription snapshots (`number`, `kind`: `DRAFT | CORRECTED | VALIDATED`, `blocks` JSON, `warnings` JSON, `engine`).
- **`DigitalJob`**: Transactional queue (`kind`: `PROCESS | PDF | LATEX | HTML`, `state`, `attempt`, `token`, `leasedUntil`, `stage`, `error`, `artifact`).
- **`StudyWork`**: Personal student copy linked to a TD/course/concours (`(userId, kind, resourceId)` composite PK, `latex`, `photo`, `correction` JSON).
- **`CncExam` / `ExamSession` / `WrittenSubmission`**: Schema defined for timed concours exam sessions (API endpoints planned).

## 4. `analytics`, `contact`, `qcm` Schemas
- **`analytics`**: `UserStreak` (Casablanca date-keyed streak & record), `DailyActivityLog` (per-day, per-subject counters), `RecentDocument`, `ActivityReceipt` (idempotency).
- **`contact`**: `ContactTicket` (`TicketCategory`, `TicketStatus`), `ContactMessage`, `Notification`.
- **`qcm`**: `QcmQuestion`, `QcmChoice`, `QcmMastery`, `QcmSession`, `QcmAnswer`, `QcmSpacedRepetition`.
