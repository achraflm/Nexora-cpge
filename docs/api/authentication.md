# Authentication & Security Architecture

## 1. End-to-End Authentication Flow

```mermaid
sequenceDiagram
  actor User
  participant BFF as Next.js BFF (/app/api/auth/*)
  participant GW as Express Gateway (:4000)
  participant Auth as auth-user-service (:4001)

  User->>BFF: POST /api/auth/login (email, password)
  BFF->>GW: POST /api/auth/login
  GW->>Auth: POST /auth/login (x-internal-secret)
  Auth-->>GW: { accessToken (15m), refreshToken (30d), user }
  GW-->>BFF: 200 OK + tokens
  BFF-->>User: Set-Cookie: nexora_access (HttpOnly), nexora_refresh (HttpOnly)
```

## 2. Trust Boundaries & Headers

1. **Browser $\leftrightarrow$ Next.js BFF**:
   - Cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production HTTPS.
   - All mutating BFF routes (`POST`, `PUT`, `PATCH`, `DELETE`) verify `Origin` matches `APP_ORIGIN` (`frontend/lib/api-request.ts`).
2. **Next.js BFF $\leftrightarrow$ API Gateway**:
   - BFF reads `nexora_access` cookie and sends `Authorization: Bearer <accessToken>`.
   - On `401`, BFF transparently calls `/api/auth/refresh` using `nexora_refresh` and retries once.
3. **API Gateway $\leftrightarrow$ Domain Microservices**:
   - Gateway strips any client-forged `x-user-*` or `x-internal-secret` headers.
   - Gateway verifies JWT signature with `JWT_ACCESS_SECRET` and injects `x-user-id`, `x-user-role`, and `x-internal-secret`.
   - Every microservice rejects requests lacking the exact `INTERNAL_SECRET` (`createServiceApp` middleware in `@cnc/common`).
4. **Role-Based Access Control (RBAC)**:
   - `requireUser()` requires any authenticated user.
   - `requireUser('STUDENT')` restricts workspace & study-work endpoints to students.
   - `requireUser('ADMIN')` protects account administration, resource publication, and classical library management.
