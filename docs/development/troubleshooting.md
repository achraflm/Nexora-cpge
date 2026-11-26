# Troubleshooting Guide

## 1. Document Scan Falls Back to Legacy `RapidOCR / RapidLaTeXOCR`
- **Symptom**: Version metadata shows `RapidOCR ONNX Runtime / RapidLaTeXOCR (CPU)` instead of `PP-OCRv5 Latin / HTR joint (RIMES) / Pix2Text MFD 1.5 / Pix2Text MFR 1.5 / OnnxTR FormulaNet`.
- **Cause**: `DOCUMENT_CV_MODELS_DIR` points to `.nexora-vision/cv-light-models` or an old worker process did not reload `backend/.env`.
- **Fix**: Verify `backend/.env` sets `DOCUMENT_CV_PYTHON` to `.nexora-vision/cv-run/Scripts/python.exe` and `DOCUMENT_CV_MODELS_DIR` to `.nexora-vision/cv-models`, then restart `npm --prefix backend run dev`.

## 2. PostgreSQL Connection Refused on Port `5434`
- **Cause**: The Docker Compose PostgreSQL container is stopped.
- **Fix**: Run `npm --prefix backend run infra:up` (or `docker compose -f backend/compose.yaml up -d postgres`).

## 3. PDF Export Fails (`nexora-documents:cpu` Not Found)
- **Cause**: The sandboxed XeLaTeX Docker image has not been built locally.
- **Fix**: Build from the repository root:
  `docker build --target runtime -f backend/document-processor/Dockerfile -t nexora-documents:cpu .`

## 4. `PrismaClientInitializationError` or Missing Generated Client
- **Cause**: `prisma generate` has not been run after pulling schema changes.
- **Fix**: Run `npm --prefix backend run db:generate`.

## 5. `503 SERVICE_UNAVAILABLE` from API Gateway (`:4000`)
- **Cause**: One of the six domain services (`4001–4006`) failed to start (often due to a missing `JWT_ACCESS_SECRET` or `INTERNAL_SECRET` in `backend/.env`).
- **Fix**: Check `http://localhost:4000/api/health` to identify which service is down and inspect its console output in `npm --prefix backend run dev`.
