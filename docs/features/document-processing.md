# Feature: Document Processing & Asynchronous Job Queue

## A. Overview
Long-running tasks — PDF rasterization, Nexora Next Vision recognition, and Dockerized XeLaTeX PDF/ZIP/HTML export — are decoupled from HTTP request handlers via a **PostgreSQL-backed transactional job queue**.

## B. Architecture & Implementation
- **Worker Entry Point**: `backend/services/exam-submission-service/src/workspace/worker.ts` (run under `tsx watch` via `npm run documents:worker -w exam-submission-service`).
- **Queue Engine**: `backend/services/exam-submission-service/src/workspace/jobs.ts`:
  - `claimJob()`: Atomically claims the oldest `QUEUED` job (or stale `RUNNING` job whose `leasedUntil <= now`) using `prisma.digitalJob.updateManyAndReturn`, assigning a unique `token` UUID, incrementing `attempt`, and setting a 125-second lease (`leaseDuration = 125_000`).
  - `matchesJob(id, token)`: Every state transition verifies that the worker still holds the active lease token, preventing split-brain overwrites.
  - `maxAttempts = 5`: Jobs that crash 5 times transition to `FAILED` with a user-visible error message.
  - `resumeLegacyScanJobs()`: Automatically migrates retired recognizer names (`ollama`, `pix2text`, `mathpix`) to `cv`.
- **Subprocess Bridges**:
  - `cv-scan.ts`: Streams page bytes to `cv_scan.py`, applies `cleanMath` and `repairEquationSyntax`, and caps confidence at `0.79` if an equation still fails `safeEquation`.
  - `processor.ts`: Invokes the Docker container `nexora-documents:cpu` (`backend/document-processor/cli.mjs`) for PDF rasterization (`PROCESS`) and export generation (`PDF`, `LATEX`, `HTML`).

## C. Configuration
- `DOCUMENT_CV_PYTHON`: Absolute path to `.nexora-vision/cv-run/Scripts/python.exe`
- `DOCUMENT_CV_MODELS_DIR`: Absolute path to `.nexora-vision/cv-models`
- `DOCUMENT_CV_MAX_SIDE`: Max page dimension in pixels (`640`–`2300`, default `1800`)
- `DOCUMENT_CV_FORMULA_MODELS`: `ensemble` (default) or `primary`
- `DOCUMENT_CV_DEVICE`: `cpu` (default) or `auto` (CUDA / DirectML)
- `DOCUMENT_PROCESSOR_IMAGE`: Docker image name (`nexora-documents:cpu`)

## D. Status & Testing
- **Tests**: Covered by `scans.test.ts` (lease expiration, concurrency isolation, rerun limits) and `processor.test.mjs`.
- **Status**: **Fully implemented**.
