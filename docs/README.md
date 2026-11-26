# Nexora CPGE — Technical Documentation Hub

Welcome to the central engineering documentation for **Nexora CPGE** — a full-stack educational platform for Moroccan CNC and French CPGE preparation featuring **Nexora Next Vision** (handwritten scientific document digitization to structured LaTeX and compiled PDFs).

---

## Documentation Directory

### 1. System Architecture
- [System Overview](architecture/system-overview.md) — High-level topology, bounded contexts, and request lifecycle
- [Frontend Architecture](architecture/frontend-architecture.md) — Next.js 16 App Router, feature modules, BFF API proxies, KaTeX & PDF.js
- [Backend Architecture](architecture/backend-architecture.md) — Express 5 API Gateway, 6 domain microservices, `@cnc/common`, background workers
- [Database Architecture](architecture/database-architecture.md) — PostgreSQL 16 logical multi-schema design & Prisma 6 ownership
- [Infrastructure](architecture/infrastructure.md) — Docker Compose, XeLaTeX sandbox container, LibreOffice converter, Redis & MinIO
- [Architecture Decisions (ADRs)](architecture/architecture-decisions.md) — Recorded technical trade-offs and justifications

### 2. Feature Documentation
- [Feature Ownership Matrix](features/feature-overview.md) — Complete end-to-end map of all 8 platform features
- [Digital Document Workspace](features/document-workspace.md) — Folders, multi-page uploads, versioning, human review UI, study-work linking
- [Document Processing & Job Queue](features/document-processing.md) — PostgreSQL job leasing, PDF.js rasterization, export workers
- [Nexora Next Vision (CV Engine)](features/nexora-next-vision.md) — Preprocessing, Pix2Text MFD 1.5, Dual-ONNX MFR 1.5 + FormulaNet consensus, Lexicon CTC HTR
- [LaTeX Generation & Compilation](features/latex-generation.md) — Safe AST/KaTeX validation, TeX injection protection, XeLaTeX Docker sandbox, HTML/ZIP exports
- [Platform Features (Auth, Catalog, Concours, Analytics, Contact, Adaptive QCM)](features/platform-features.md) — Implementation status and ownership

### 3. API & Authentication
- [API Overview](api/api-overview.md) — Gateway routing, rate limiting, standard error contracts
- [Endpoints Reference](api/endpoints.md) — Complete REST endpoint catalog across all 6 services and Next.js BFF routes
- [Authentication & Security](api/authentication.md) — JWT access/refresh lifecycle, HTTP-only cookies, RBAC, internal secret verification

### 4. Database Reference
- [Schema Reference](database/schema.md) — Detailed entity reference across `auth`, `catalog`, `exam`, `analytics`, `contact`, `qcm`
- [Entities & Relations (ER Diagrams)](database/entities-and-relations.md) — Mermaid ER diagrams and cross-schema invariants
- [Migrations & Seeding](database/migrations.md) — Prisma generation, schema push, SQL scripts, and demo seeding

### 5. Development & Operations
- [Installation Guide](development/installation.md) — Prerequisites, local database, Python 3.12 CV environment, Docker images
- [Development Workflow](development/development-workflow.md) — Running all services, hot reload (`tsx watch`), workspace scripts
- [Coding Conventions](development/coding-conventions.md) — TypeScript, Python, Zod validation, and security standards
- [Testing & Benchmarks](development/testing.md) — Unit, integration, regression, and CV evaluation commands
- [Troubleshooting](development/troubleshooting.md) — Resolving common runtime, database, Docker, and ONNX issues

### 6. Deployment
- [Docker & Containers](deployment/docker.md) — Document processor and converter images, Compose services
- [Environment Configuration](deployment/environment-configuration.md) — Complete environment variable specification (zero secrets)
- [Production Deployment](deployment/production-deployment.md) — Topology, HTTPS cookies, process supervision, backups, CPU/GPU tuning

### 7. Engineering Reports & Audits
- [Repository Audit Report](reports/repository-audit.md) — Full architectural, dependency, and hygiene audit
- [Refactoring & Cleanup Report](reports/refactoring-report.md) — Verified dead code, temporary files, and dependency removals
- [Technical Debt & Roadmap](reports/technical-debt.md) — Honest implementation status (Implemented vs. Partial vs. Planned)
- [Nexora Next Vision Benchmark Report](../evaluation/NEXORA_BENCHMARK_REPORT.md) — Empirical accuracy, CER/WER, TER, latency, and RAM results
