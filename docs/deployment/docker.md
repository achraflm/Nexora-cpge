# Docker & Containerization Guide

## 1. Backing Infrastructure (`backend/compose.yaml`)

```bash
# Start PostgreSQL 16 (5434), Redis 7 (6379), MinIO (9000/9001)
npm --prefix backend run infra:up

# Stop containers while preserving named data volumes
npm --prefix backend run infra:down
```

## 2. Sandboxed Document Processor (`backend/document-processor/Dockerfile`)
Builds the isolated Node.js 24 + PDF.js + KaTeX + XeLaTeX compilation runtime:

```bash
docker build --target runtime -f backend/document-processor/Dockerfile -t nexora-documents:cpu .
```

**Security flags enforced at runtime by `exam-submission-service/src/workspace/processor.ts`**:
- `--network=none` (zero outbound network access during compilation)
- `--read-only` root filesystem with bounded `/tmp` tmpfs
- Non-root container user and strict memory/CPU caps
- `xelatex --no-shell-escape --interaction=nonstopmode`

## 3. Resource Converter (`backend/converter/Dockerfile`)
Builds the isolated LibreOffice + Pandoc container for converting admin-uploaded `.doc`/`.docx`/`.tex` files:

```bash
docker build -f backend/converter/Dockerfile -t nexora-converter:local backend/converter
```
