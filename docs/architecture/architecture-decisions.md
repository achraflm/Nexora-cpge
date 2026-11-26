# Architecture Decision Records (ADRs)

## ADR-001: Pure ONNX Computer Vision Pipeline (No Local LLMs)
- **Context**: An earlier prototype used local Vision LLMs (Ollama / Qwen-VL), requiring ~9 GB of model weights, high RAM/VRAM, slow inference, and frequent mathematical hallucination.
- **Decision**: Replace all LLMs with **Nexora Next Vision**, a modular pure-CV ONNX pipeline (`PP-OCRv4/v5` + `htr-joint` CRNN-CTC + `Pix2Text MFD 1.5` + Dual-ONNX `Pix2Text MFR 1.5` & `OnnxTR FormulaNet`).
- **Consequences**: 96.6% storage reduction (`~9,000 MiB` $\to$ `310.1 MiB`), deterministic CPU execution (`~680 MiB` RSS), optional GPU acceleration, and `97.7%–100%` normalized accuracy on handwritten mathematical benchmarks.

## ADR-002: Dual-ONNX Consensus & Calibration over Single-Model Inference
- **Context**: `Pix2Text MFR 1.5` excels on general layout/printed math (`83.7%` on external handwritten math) while `OnnxTR FormulaNet` excels on human handwritten symbols (`97.7%`, `100%` on shadow holdout). `PP-FormulaNet_plus-S` adds +48s CPU latency and +525 MiB RAM with lower accuracy (`62.8%`).
- **Decision**: Use `Pix2Text MFR 1.5` + `OnnxTR FormulaNet` + morphological `ink_normalized_crop` multi-view tie-breaking as the default `ensemble` mode; keep `PP-FormulaNet_plus-S` strictly opt-in (`NEXORA_USE_PADDLE_REFEREE=1`).
- **Consequences**: Full-page accuracy reaches `100%` on both `regional-reference` and `ailettes-reference` while keeping CPU latency ~14s per page and exposing alternative readings when models disagree.

## ADR-003: PostgreSQL Logical Multi-Schema Monolith-Ready Microservices
- **Context**: Six domain services are required by the platform specification, but operating six separate PostgreSQL servers locally is heavy.
- **Decision**: Run one PostgreSQL 16 instance with six isolated schemas (`auth`, `catalog`, `exam`, `analytics`, `contact`, `qcm`), zero cross-schema foreign keys, and independent Prisma clients.
- **Consequences**: Fast local onboarding (`docker compose up -d postgres`) while preserving clean service boundaries for independent scaling.

## ADR-004: Next.js BFF Cookie Proxy + Express Gateway Internal Secret
- **Context**: Storing JWTs in `localStorage` exposes tokens to XSS; calling domain services directly bypasses centralized auth and rate limiting.
- **Decision**: Store JWTs in `HttpOnly; SameSite=Lax` cookies managed by Next.js `/app/api/*` route handlers, validate `Origin` on writes, verify JWTs at the Express Gateway (`:4000`), and authenticate internal hops with `INTERNAL_SECRET`.
- **Consequences**: Defense-in-depth against XSS, CSRF, and direct internal service bypass.

## ADR-005: Sandboxed Docker XeLaTeX Compilation with Strict Command Allowlist
- **Context**: Compiling student-edited LaTeX directly on the host exposes RCE vectors (`\write18`, `\input{/etc/passwd}`).
- **Decision**: Validate every equation against an explicit KaTeX command allowlist (`equation.mjs`), escape all prose (`exports.mjs`), and compile inside a `--network=none --read-only` Docker container with `--no-shell-escape`.
- **Consequences**: Safe PDF exports with 100% protection against TeX injection.
