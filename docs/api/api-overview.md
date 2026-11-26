# API Overview

## 1. Gateway Routing Table (`http://127.0.0.1:4000`)

All browser traffic flows through Next.js `/app/api/*` BFF proxies to the Express 5 API Gateway (`backend/gateway/src/index.ts`), which strips `/api` and proxies to the target domain microservice:

| Public Gateway Prefix | Target Microservice | Internal Port |
| :--- | :--- | :---: |
| `/api/health` | Aggregated Gateway health check (pings all 6 services) | `4000` |
| `/api/auth`, `/api/users` | `auth-user-service` | `4001` |
| `/api/catalog` | `catalog-course-service` | `4002` |
| `/api/exams` | `exam-submission-service` (Workspace + StudyWork + Exams) | `4003` |
| `/api/analytics` | `analytics-streak-service` | `4004` |
| `/api/contact` | `admin-contact-service` | `4005` |
| `/api/qcm` | `adaptive-qcm-service` | `4006` |

## 2. Rate Limiting & Security Controls

- **Global Rate Limit**: `600` requests / 15 minutes per IP (`draft-8` standard headers).
- **Auth Rate Limit**: `20` requests / 15 minutes on `/api/auth/login`, `/api/auth/register`, and `/api/users/me/password`.
- **CORS**: Restricted to origins listed in `CORS_ORIGIN` (comma-separated, `credentials: true`).
- **Stream Forwarding**: The gateway never calls `express.json()`, allowing multipart uploads up to 25 MB to stream directly to `exam-submission-service` and `catalog-course-service`.

## 3. Standard Error Contract

All domain services return structured JSON errors via `@cnc/common` (`HttpError` & `errorHandler`):

```json
{
  "error": "BAD_REQUEST",
  "message": "Description claire de l'erreur de validation ou de métier."
}
```

Common HTTP status codes: `400` (Zod/LaTeX validation failure), `401` (missing/expired JWT), `403` (role or ownership violation), `404` (resource not found), `409` (state conflict, e.g., unreviewed flagged regions or concurrent version mismatch), `503` (downstream microservice unavailable).
