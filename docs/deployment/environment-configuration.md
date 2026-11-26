# Environment Configuration Reference

> **Security Notice**: Never commit real passwords, JWT secrets, or API keys. Keep secrets in `backend/.env` and `frontend/.env.local` (both gitignored) or your production secret manager.

## 1. Backend Environment (`backend/.env`, template: `backend/.env.example`)

| Variable | Required | Default / Example | Description |
| :--- | :---: | :--- | :--- |
| `AUTH_DATABASE_URL` | Yes | `postgresql://user:pass@127.0.0.1:5434/nexora?schema=auth` | PostgreSQL URI for `auth-user-service`. |
| `CATALOG_DATABASE_URL` | Yes | `...?schema=catalog` | PostgreSQL URI for `catalog-course-service`. |
| `EXAM_DATABASE_URL` | Yes | `...?schema=exam` | PostgreSQL URI for `exam-submission-service`. |
| `ANALYTICS_DATABASE_URL` | Yes | `...?schema=analytics` | PostgreSQL URI for `analytics-streak-service`. |
| `CONTACT_DATABASE_URL` | Yes | `...?schema=contact` | PostgreSQL URI for `admin-contact-service`. |
| `QCM_DATABASE_URL` | Yes | `...?schema=qcm` | PostgreSQL URI for `adaptive-qcm-service`. |
| `REDIS_URL` | No | `redis://127.0.0.1:6379` | Redis connection string. |
| `JWT_ACCESS_SECRET` | Yes | *(random 96-hex string)* | HMAC secret for signing/verifying JWT access tokens. |
| `INTERNAL_SECRET` | Yes | *(random 96-hex string)* | Shared secret authenticating Gateway $\to$ Microservice hops. |
| `ACCESS_TOKEN_TTL` | No | `15m` | Access token lifetime. |
| `REFRESH_TOKEN_TTL_DAYS` | No | `30` | Refresh token lifetime in days. |
| `CORS_ORIGIN` | No | `http://localhost:3000` | Comma-separated allowed browser origins. |
| `GATEWAY_PORT`, `AUTH_PORT`, `CATALOG_PORT`, `EXAM_PORT`, `ANALYTICS_PORT`, `CONTACT_PORT`, `QCM_PORT` | No | `4000`..`4006` | Service listening ports. |
| `DOCUMENT_CV_PYTHON` | For CV | `/abs/path/backend/.nexora-vision/cv-run/Scripts/python.exe` | Absolute path to Python 3.12 virtualenv for Nexora Next Vision. |
| `DOCUMENT_CV_MODELS_DIR` | For CV | `/abs/path/backend/.nexora-vision/cv-models` | Absolute path to ONNX model weights (~310 MiB). |
| `DOCUMENT_CV_MAX_SIDE` | No | `1800` | Max page side in pixels (`640`–`2300`). |
| `DOCUMENT_CV_FORMULA_MODELS` | No | `ensemble` | `ensemble` (Dual-ONNX MFR 1.5 + FormulaNet) or `primary`. |
| `DOCUMENT_CV_DEVICE` | No | `cpu` | `cpu` or `auto` (enables CUDA / DirectML when available). |
| `DOCUMENT_PROCESSOR_IMAGE` | For PDF | `nexora-documents:cpu` | Docker image tag for sandboxed PDF/XeLaTeX processing. |
| `RESOURCE_CONVERTER_IMAGE` | For Admin | `nexora-converter:local` | Docker image tag for LibreOffice/Pandoc conversion. |
| `RESOURCE_STORAGE_ROOT` | No | `/var/lib/nexora/resources` | Private filesystem root for admin-uploaded educational resources. |

## 2. Frontend Environment (`frontend/.env.local`, template: `frontend/.env.example`)

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `API_GATEWAY_URL` | No | `http://127.0.0.1:4000` | Internal URL of the Express API Gateway. |
| `APP_ORIGIN` | Yes (prod) | `http://localhost:3000` | Exact public browser origin for CSRF origin verification. |
