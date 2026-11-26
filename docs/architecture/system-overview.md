# System Architecture Overview

## 1. High-Level Topology

Nexora CPGE is organized as a **Next.js 16 Frontend + Backend-for-Frontend (BFF)** communicating through a single **Express 5 API Gateway** to **six domain microservices** backed by a **PostgreSQL 16** instance partitioned into six logical schemas, plus an isolated **Python ONNX Computer Vision engine (Nexora Next Vision)** and a **Dockerized XeLaTeX compilation runtime**.

```mermaid
flowchart TB
  Browser["Student / Admin Browser (Next.js 16 + React 19 + KaTeX + PDF.js)"]

  subgraph Frontend["Frontend & BFF (Port 3000)"]
    Pages["App Router Pages (/documents, /pochettes, /admin, /login, /)"]
    BFF["Next.js Route Handlers (/app/api/*) — Cookie Session & Proxy"]
  end

  subgraph Backend["Express 5 Backend (Monorepo Workspaces)"]
    GW["API Gateway (Port 4000)\nCORS • Rate Limit • JWT Auth • Proxy"]
    Auth["auth-user-service (4001)\nschema: auth"]
    Catalog["catalog-course-service (4002)\nschema: catalog"]
    Exam["exam-submission-service (4003)\nschema: exam"]
    Analytics["analytics-streak-service (4004)\nschema: analytics"]
    Contact["admin-contact-service (4005)\nschema: contact"]
    QCM["adaptive-qcm-service (4006)\nschema: qcm"]
    Worker["Document Workspace Worker\n(tsx watch src/workspace/worker.ts)"]
  end

  subgraph Engines["Isolated Processing & Recognition Engines"]
    CV["Nexora Next Vision (Python 3.12 + ONNX Runtime)\nPP-OCRv4/v5 • HTR-Joint • Pix2Text MFD/MFR 1.5 • OnnxTR FormulaNet"]
    Tex["Docker Document Processor (nexora-documents:cpu)\nNode.js PDF.js + XeLaTeX / TeX Live"]
    Conv["Docker Resource Converter (nexora-converter:local)\nLibreOffice + Pandoc"]
  end

  subgraph Infra["Local Infrastructure (backend/compose.yaml)"]
    PG[("PostgreSQL 16\nPort 5434 (6 Logical Schemas)")]
    Redis[("Redis 7\nPort 6379")]
    MinIO[("MinIO S3\nPort 9000/9001")]
  end

  Browser --> Pages
  Pages --> BFF
  BFF -->|"Bearer JWT + Origin Check"| GW
  GW -->|"x-internal-secret + x-user-*"| Auth
  GW --> Catalog
  GW --> Exam
  GW --> Analytics
  GW --> Contact
  GW --> QCM

  Auth & Catalog & Exam & Analytics & Contact & QCM --> PG
  Worker -->|"Atomic Job Lease"| PG
  Worker --> CV
  Worker --> Tex
  Catalog --> Conv
  Infra -.-> Redis & MinIO
```

## 2. Core Architectural Boundaries

| Layer | Responsibility | Key Principle |
| :--- | :--- | :--- |
| **`shared/`** | Cross-stack domain contracts (`shared/digitization/contracts.ts`, `shared/academic/*`) | Single source of truth for block kinds, bounds, CPGE curriculum, and academic metadata. |
| **`frontend/`** | Presentation, KaTeX rendering, PDF.js viewing, HTTP-only cookie management | Never connects directly to PostgreSQL; all mutations flow through `/app/api/*` BFF proxies with origin verification. |
| **`backend/gateway/`** | Single entry point (`:4000`), CORS, rate limiting, JWT signature verification, header injection | Does not parse JSON bodies (streams multipart uploads directly to services). |
| **`backend/packages/common/`** | Shared Express app factory, centralized `.env` loading, `HttpError`, `requireUser()` RBAC, internal-secret guard | Eliminates duplicated middleware across the six domain services. |
| **`backend/services/*`** | Domain-isolated Express 5 services with dedicated Prisma 6 clients and PostgreSQL schemas | Strict schema isolation — no cross-schema SQL joins. |
| **`backend/document-processor/`** | Python ONNX CV recognition (`cv_scan.py`) + Node.js LaTeX/HTML/PDF export & Docker TeX compilation | Pure computer vision (zero LLMs); strict KaTeX & TeX injection validation before compilation. |

## 3. Request Lifecycle

1. The browser sends a request with HTTP-only session cookies (`nexora_access`, `nexora_refresh`) to a Next.js Route Handler (`/app/api/*`).
2. The BFF validates the request origin (`assertSameOrigin`), reads the access token cookie (transparently refreshing via `/api/auth/refresh` if expired), and forwards the request to the API Gateway (`http://127.0.0.1:4000`) with an `Authorization: Bearer <jwt>` header.
3. The API Gateway enforces rate limits, verifies the JWT with `JWT_ACCESS_SECRET`, strips client-supplied identity headers, injects trusted `x-user-id`, `x-user-role`, and `x-internal-secret` headers, and proxies the request to the target microservice.
4. The microservice verifies `x-internal-secret`, validates payloads with **Zod**, executes business logic via **Prisma 6**, and returns structured JSON (or binary PDF/ZIP/image streams).
