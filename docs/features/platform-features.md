# Feature: Core Educational Platform Features

This document summarizes the ownership, architecture, and real implementation status of the six other platform domains alongside the Document Workspace and Nexora Next Vision.

---

## 1. Authentication & User Management (`auth-user-service`, Port 4001)
- **Status**: **Fully implemented**.
- **Capabilities**: Student registration (`MP`/`PSI`/`TSI`, `SUP`/`SPE`), login, refresh-token rotation with revocation, self-profile update, password change, student account deactivation, and full Admin user management (`GET/POST/PATCH /users`, status toggle).
- **Key Files**: `backend/services/auth-user-service/src/`, `backend/gateway/src/authenticate.ts`, `frontend/lib/server-auth.ts`, `frontend/app/login/`, `frontend/app/signup/`, `frontend/components/AdminAccounts.tsx`.
- **Database (`auth`)**: `User`, `Student`, `Administrator`, `RefreshToken`.

## 2. Courses, TD & Resource Catalog (`catalog-course-service`, Port 4002)
- **Status**: **Implemented for published resources, chapter materials, and external resources**; generic CRUD endpoints (`/catalog/subjects`, `/catalog/chapters/:id`, `/catalog/books`) remain scaffolded (`501 Not Implemented` stubs).
- **Capabilities**: Editorial CPGE catalog (MPSI/SUP, MP/SPE), LaTeX section parser (`shared/academic/chapter-latex.ts`), interactive PDF/HTML reading (`CoursePdfReader.tsx`, `ChapterMaterials.tsx`), admin resource upload with isolated LibreOffice/Pandoc PDF conversion (`backend/converter/`), and approval/publication workflow.
- **Database (`catalog`)**: `Subject`, `Chapter`, `Lesson`, `Exercise`, `ExerciseAttempt`, `EducationalResource`, `ChapterMaterial`, `ExternalResource`, `ReferenceBook`.

## 3. Concours Annales & Classical Problem Library (`catalog-course-service` + `exam-submission-service`)
- **Status**: **Classical library & static CNC PDF annales implemented; timed exam sessions (`CncExam` / `ExamSession`) planned**.
- **Capabilities**: Browseable CNC/French concours PDF archive (`frontend/public/annales/`), curated classical CPGE problems (`ClassicProblem`, `ClassicProgress`, `ClassicReview`), and student written/scanned solution deposits (`StudyWork` linked to `DigitalDocument` folders).
- **Key Files**: `frontend/components/ClassicalLibrary.tsx`, `ConcoursPdfExamViewer.tsx`, `StudyWorkDeposit.tsx`, `backend/services/exam-submission-service/src/study-work.*`.

## 4. Analytics & Casablanca Streak (`analytics-streak-service`, Port 4004)
- **Status**: **Fully implemented**.
- **Capabilities**: Daily activity logging by subject (`MATH`, `PHYS`, `CHEM`, `SI`, `INFO`, `LANG`), recent document history, idempotent `ActivityReceipt` tracking, and daily study streak computation strictly in `Africa/Casablanca` (`UTC+1`) local calendar dates (preserving all-time record on reset).
- **Database (`analytics`)**: `UserStreak`, `DailyActivityLog`, `RecentDocument`, `ActivityReceipt`.

## 5. Contact, Support Tickets & Errata (`admin-contact-service`, Port 4005)
- **Status**: **Fully implemented**.
- **Capabilities**: Student ticket creation, errata reports linked to resources, threaded student-admin messaging (`ContactMessage`), ticket status transitions, and internal notifications (`Notification`).
- **Key Files**: `frontend/components/TicketInbox.tsx`, `backend/services/admin-contact-service/src/`.

## 6. Adaptive QCM & Spaced Repetition — Project 15 (`adaptive-qcm-service`, Port 4006)
- **Status**: **Core adaptive scoring and spaced-repetition algorithm implemented and unit-tested (`6/6` tests passing); HTTP session persistence endpoints partially connected**.
- **Capabilities**: Mastery index updates bounded to `[0, 100]`, response-time weighting factor $\phi \in [0.5, 1.3]$, adaptive difficulty selection ($D \in \{1..4\}$), and spaced repetition intervals (`J+1 -> J+3 -> J+7 -> J+21 -> Mastered`).
- **Database (`qcm`)**: `QcmQuestion`, `QcmChoice`, `QcmMastery`, `QcmSession`, `QcmAnswer`, `QcmSpacedRepetition`.
