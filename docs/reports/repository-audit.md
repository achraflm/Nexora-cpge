# Repository Audit Report

**Date**: November 2026  
**Scope**: Full-stack audit of `frontend/`, `backend/`, `shared/`, `docs/`, `documentation/`, `microservices/`, `evaluation/`, and repository root.

---

## 1. Architectural Strengths Observed
- **Clean Backend Service Isolation**: Six domain-focused Express 5 services behind a streaming API Gateway (`:4000`), unified by `@cnc/common`, with six isolated PostgreSQL 16 logical schemas and zero cross-schema SQL joins.
- **Production-Grade Digitization Security**: Strict Zod schemas (`z.strictObject`), KaTeX command allowlisting (`equation.mjs`), TeX escaping (`exports.mjs`), Docker `--network=none --read-only` XeLaTeX compilation, and HTTP-only BFF cookie auth with CSRF origin verification.
- **Lightweight Pure-CV Engine**: Nexora Next Vision (`310.1 MiB` ONNX bundle) replaces the prior 9 GB local LLM with `97.7%–100%` normalized mathematical accuracy and `0.0%` French HTR CER on both reference suites.

## 2. Structural & Hygiene Findings Identified

| Category | Finding | Severity | Action Taken |
| :--- | :--- | :---: | :--- |
| **Root Pollution** | 75 abandoned `pip-*` temporary extraction directories (`pip-build-tracker-*`, `pip-metadata-*`, `pip-install-*`, `pip-ephem-wheel-cache-*`, `pip-unpack-*`) sat at the repository root. | High | **Removed all 75 directories** and added `/pip-*/` to `.gitignore`. |
| **Dead Frontend Code** | 3 unreferenced legacy monolith components (`ContactAdminTemplate.tsx` 1,122 lines, `PersonalWorkspaceModal.tsx` 963 lines, `StudentDrawer.tsx` 1,541 lines) + 3 unused UI demo stubs (`ui/demo.tsx`, `ui/border-beam-demo.tsx`, `ui/glass-folder-cards-demo.tsx`) totaling **~3,700 lines of dead code**. | Medium | **Verified 0 references and removed all 6 files.** |
| **Unused Dependency** | `@base-ui/react` in `frontend/package.json` had 0 imports anywhere in the codebase. | Low | **Removed from `frontend/package.json`.** |
| **Worker Hot Reload** | `backend/services/exam-submission-service/package.json` ran `documents:worker` via `tsx` instead of `tsx watch`, causing stale in-memory code and stale `.env` model paths during development. | High | **Updated to `tsx watch src/workspace/worker.ts`** and added automatic `cv-light-models` $\to$ `cv-models` upgrade in `cv_scan.py`. |
| **Fragmented Documentation** | Documentation was scattered across `docs/*.md`, `docs/digitization/*.md`, `docs/architecture/*.md`, and `documentation/` without a unified engineering index or feature-by-feature specs. | Medium | **Created structured documentation hub** (`docs/README.md`, `architecture/`, `features/`, `api/`, `database/`, `development/`, `deployment/`, `reports/`) and updated root `README.md`. |
| **Retained Separate Workspaces** | `microservices/` (standalone NestJS foundation), `documentation/` (LaTeX academic report sources), and `archive/` (gitignored historical snapshots) exist alongside the active stack. | Info | **Retained safely** (no destructive deletion of user academic reports or independent NestJS foundation; documented clearly in `refactoring-report.md`). |
