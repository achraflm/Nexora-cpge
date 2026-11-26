# Technical Debt & Implementation Status Report

This document honestly distinguishes **fully implemented**, **partially implemented**, and **planned** capabilities, along with prioritized architectural debt items.

## 1. Implementation Coverage Matrix

| Feature / Subsystem | Status | Notes |
| :--- | :---: | :--- |
| **Auth & Account Administration** | Fully Implemented | Registration, JWT + refresh rotation, RBAC, profile settings, admin panel. |
| **Digital Document Workspace** | Fully Implemented | Folders, multi-page uploads, versioning, ReviewEditor with confidence/reason/crops, StudyWork linking. |
| **Nexora Next Vision (CV Engine)** | Fully Implemented | Dual-ONNX MFR 1.5 + FormulaNet, Pix2Text MFD 1.5, Lexicon CTC HTR, `ModelRegistry`, CPU/GPU profiles. |
| **LaTeX Generation & Sandboxed PDF Export** | Fully Implemented | KaTeX allowlist, TeX escaping, Docker XeLaTeX compilation, ZIP & offline HTML exports. |
| **Analytics & Casablanca Streak** | Fully Implemented | Daily subject counters, recent documents, UTC+1 Casablanca streak & record logic. |
| **Contact, Tickets & Errata** | Fully Implemented | Ticket workflow, threaded messaging, internal notifications. |
| **Catalog, Chapter Materials & Classical Library** | Partially Implemented | Published resources, LibreOffice/Pandoc converter, chapter materials, and classical CPGE library are live; generic `/catalog/subjects`, `/catalog/chapters/:id`, `/catalog/books` routes remain `501` stubs. |
| **Adaptive QCM (Project 15)** | Partially Implemented | Core adaptive scoring & spaced-repetition engine is implemented and unit-tested (`6/6` tests passing); HTTP session persistence endpoints remain to be wired. |
| **Timed Concours Exam Sessions** | Planned | Prisma models (`CncExam`, `ExamSession`, `WrittenSubmission`) exist in `exam` schema; HTTP routes in `exam-submission-service/src/index.ts` are currently `501` stubs. |

## 2. Prioritized Technical Debt Roadmap

1. **P1 — Persistent Python Worker Daemon (Optional Throughput Upgrade)**:
   - Currently `cv-scan.ts` spawns `cv_scan.py` per page (taking ~14s cold CPU per page). Wrapping `cv_scan.py` in a long-lived local IPC/stdio worker loop inside `worker.ts` will keep `ModelRegistry` warm across consecutive pages, reducing warm page latency by ~3–4s.
2. **P2 — Complete Adaptive QCM & Timed Exam HTTP Routes**:
   - Wire `adaptive-qcm-service` session endpoints to its already-tested scoring engine and implement `exam-submission-service` timed exam session routes.
3. **P3 — Migrate Frontend Flat Components into Feature Subfolders**:
   - `frontend/components/digital-workspace/` and `document-studio/` are already cleanly modularized; progressively group the remaining ~35 root files in `frontend/components/` into `auth/`, `catalog/`, `classical/`, `pochettes/`, and `admin/` feature folders.
4. **P4 — Consolidate Legacy `docs/` Root Files**:
   - Older historical audit files in `docs/*.md` and `docs/digitization/*.md` are preserved for traceability; new documentation should be authored exclusively under the structured `docs/{architecture,features,api,database,development,deployment,reports}/` hierarchy.
5. **P5 — CI/CD Pipeline**:
   - Add a GitHub Actions workflow running `backend` typecheck + tests, `frontend` typecheck + tests, `processor.test.mjs`, and Python `unittest` on every pull request.
