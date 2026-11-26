# Nexora CPGE

**Nexora CPGE** is a full-stack educational platform for Moroccan CNC and French CPGE preparation (`MP`, `PSI`, `TSI` — `SUP` / `SPE`), combining structured courses, TD exercises, concours annales, classical problem libraries, study analytics, adaptive QCM, and **Nexora Next Vision** — a lightweight, pure Computer Vision engine that converts handwritten student documents into structured LaTeX and compiled PDFs.

---

## Key Capabilities & Status

| Domain | Status | Summary |
| :--- | :---: | :--- |
| **Digital Document Workspace** | Implemented | Private folders, multi-page photo/PDF uploads, immutable draft/validated versions, side-by-side human review UI with crop & confidence attribution, and PDF/LaTeX ZIP/offline HTML exports. |
| **Nexora Next Vision (CV Engine)** | Implemented | 100% local, zero-LLM ONNX pipeline (`310.1 MiB` weights): `PP-OCRv4/v5` + `htr-joint` French CRNN-CTC with lexicon rescoring + `Pix2Text MFD 1.5` + Dual-ONNX `Pix2Text MFR 1.5` & `OnnxTR FormulaNet` consensus. |
| **LaTeX & Sandboxed PDF Export** | Implemented | Strict KaTeX command allowlisting, TeX injection protection, and isolated Docker XeLaTeX compilation (`--network=none --read-only --no-shell-escape`). |
| **Accounts & Administration** | Implemented | Registration (`MP`/`PSI`/`TSI`), HTTP-only cookie BFF sessions, JWT + rotating refresh tokens, RBAC, and Admin account management. |
| **Courses, TD & Classical Library** | Implemented (CRUD stubs partial) | Editorial CPGE courses, LaTeX section parser, LibreOffice/Pandoc resource converter, static CNC annales, classical CPGE library, and `StudyWork` copy deposits. |
| **Analytics & Casablanca Streak** | Implemented | Daily subject activity counters, recent documents, and `Africa/Casablanca` (`UTC+1`) streak tracking. |
| **Contact & Errata** | Implemented | Student support tickets, resource errata, threaded admin replies, and internal notifications. |
| **Adaptive QCM (Project 15)** | Core Engine Tested | Adaptive difficulty & spaced repetition (`J+1 -> J+3 -> J+7 -> J+21`) unit-tested; HTTP session endpoints partially connected. |

---

## Architecture & Tech Stack

- **Frontend (`frontend/`)**: Next.js 16 (App Router), React 19, TypeScript 5.7, Tailwind CSS v4, KaTeX 0.19, PDF.js 6.5.
- **Backend (`backend/`)**: Express 5 API Gateway (`:4000`) + 6 domain microservices (`4001–4006`), Prisma 6, PostgreSQL 16 (6 isolated logical schemas), Redis 7, MinIO.
- **Shared Contracts (`shared/`)**: Cross-stack digitization block types (`shared/digitization/contracts.ts`) and CPGE curriculum/LaTeX utilities (`shared/academic/`).
- **Computer Vision & Export (`backend/document-processor/`)**: Python 3.12 + ONNX Runtime + OpenCV + Node.js PDF.js/KaTeX/XeLaTeX Docker runtime.

```
projet/
├── frontend/                   # Next.js 16 App Router, BFF /app/api/* proxies, feature UI modules
├── backend/
│   ├── gateway/                # Express 5 API Gateway (CORS, rate limits, JWT auth, proxy)
│   ├── packages/common/        # Shared @cnc/common middleware, env loader, error handling
│   ├── services/               # 6 domain services (auth, catalog, exam, analytics, contact, qcm)
│   ├── document-processor/     # Nexora Next Vision (Python ONNX) + LaTeX/PDF/HTML/ZIP engine
│   ├── converter/              # Sandboxed LibreOffice + Pandoc resource converter container
│   └── compose.yaml            # Local PostgreSQL 16, Redis 7, MinIO infrastructure
├── shared/                     # Shared TypeScript domain contracts & CPGE curriculum
├── evaluation/                 # Reproducible CV benchmark reports
├── docs/                       # Complete technical documentation hub (docs/README.md)
└── microservices/              # Standalone NestJS architectural foundation
```

---

## Quick Start (Local Development)

### 1. Backend & Database
```bash
cd backend
cp .env.example .env            # Fill JWT_ACCESS_SECRET, INTERNAL_SECRET, and CV paths
npm ci
docker compose up -d postgres redis
npm run db:generate
npm run db:migrate
npm run db:seed:demo
npm run courses:import
npm run dev                     # Starts Gateway, 6 services, and document worker (tsx watch)
```

Use these commands with a new local database. For an existing volume created before Prisma Migrate, follow the [database baseline adoption guide](docs/database/DATABASE_BASELINE.md#adopter-une-base-existante). Gateway replicas use shared Redis quotas. See the [rate-limiting guide](docs/security/RATE_LIMITING.md).

### 2. Frontend
```bash
cd frontend
cp .env.example .env.local
npm ci
npm run dev                     # Starts Next.js on http://localhost:3000
```

Verify gateway health at `http://localhost:4000/api/health` and open `http://localhost:3000/login`.  
For Python 3.12 ONNX setup and Docker XeLaTeX image builds, see [docs/development/installation.md](docs/development/installation.md).

---

## Verification & Testing

```bash
# Backend typecheck & all 6 microservice test suites (54 tests)
npm --prefix backend run typecheck
npm --prefix backend test

# Frontend typecheck & workspace/SSR tests (14 tests)
npm --prefix frontend run typecheck

# Document processor LaTeX/HTML/PDF & security tests (8 tests)
node --test backend/document-processor/test/processor.test.mjs

# Nexora Next Vision Python CV unit tests (23 tests)
python -m unittest discover -s backend/document-processor/test -p "*_test.py" -v
```

---

## Documentation Hub

Explore the complete engineering documentation starting at **[docs/README.md](docs/README.md)**:

- **Architecture**: [System Overview](docs/architecture/system-overview.md) · [Frontend](docs/architecture/frontend-architecture.md) · [Backend](docs/architecture/backend-architecture.md) · [Database](docs/architecture/database-architecture.md) · [Infrastructure](docs/architecture/infrastructure.md) · [ADRs](docs/architecture/architecture-decisions.md)
- **Features**: [Feature Ownership Matrix](docs/features/feature-overview.md) · [Document Workspace](docs/features/document-workspace.md) · [Document Processing](docs/features/document-processing.md) · [Nexora Next Vision](docs/features/nexora-next-vision.md) · [LaTeX Generation](docs/features/latex-generation.md) · [Platform Features](docs/features/platform-features.md)
- **API & Database**: [API Overview](docs/api/api-overview.md) · [Endpoints Reference](docs/api/endpoints.md) · [Authentication](docs/api/authentication.md) · [Schema](docs/database/schema.md) · [ER Diagrams](docs/database/entities-and-relations.md) · [Migrations](docs/database/migrations.md)
- **Development & Deployment**: [Installation](docs/development/installation.md) · [Workflow](docs/development/development-workflow.md) · [Testing](docs/development/testing.md) · [Troubleshooting](docs/development/troubleshooting.md) · [Docker](docs/deployment/docker.md) · [Environment Config](docs/deployment/environment-configuration.md) · [Production](docs/deployment/production-deployment.md)
- **Reports**: [Repository Audit](docs/reports/repository-audit.md) · [Refactoring & Cleanup](docs/reports/refactoring-report.md) · [Technical Debt](docs/reports/technical-debt.md) · [CV Benchmark Report](evaluation/NEXORA_BENCHMARK_REPORT.md)
