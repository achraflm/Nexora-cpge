# Development Workflow

## 1. Running the Full Stack Locally

- **Infrastructure**: `npm --prefix backend run infra:up` (starts PostgreSQL 16, Redis 7, MinIO)
- **Backend + Gateway + Document Worker**: `npm --prefix backend run dev`
  - Uses `concurrently` to start all 8 processes with color-coded logs: `gateway`, `auth`, `catalog`, `exam`, `analytics`, `contact`, `qcm`, and `documents` (`tsx watch src/workspace/worker.ts`).
- **Frontend**: `npm --prefix frontend run dev` (Next.js 16 dev server on `http://localhost:3000`).

## 2. Hot Reload Behavior
- All 6 Express services, the API Gateway, and the `documents:worker` process run under **`tsx watch`**, automatically restarting on TypeScript edits.
- Python recognition (`backend/document-processor/cv_scan.py`) is invoked cleanly per document page and caches ONNX sessions via `ModelRegistry`.
- If you modify `backend/.env`, restart `npm --prefix backend run dev` so parent environment variables are refreshed.

## 3. Useful Monorepo Commands

| Area | Command | Purpose |
| :--- | :--- | :--- |
| **Backend** | `npm --prefix backend test` | Run unit tests across all 6 backend workspaces. |
| **Backend** | `npm --prefix backend run typecheck` | Run `tsc` across gateway, `@cnc/common`, and all 6 services. |
| **Frontend** | `npm --prefix frontend run typecheck` | Run `tsc --noEmit` on Next.js app and components. |
| **Document Processor** | `node --test backend/document-processor/test/processor.test.mjs` | Verify LaTeX/HTML/PDF export & TeX injection guards. |
| **Nexora Next Vision** | `python -m unittest discover -s backend/document-processor/test -p "*_test.py" -v` | Run Python CV, consensus, HTR rescoring, and layout tests. |
