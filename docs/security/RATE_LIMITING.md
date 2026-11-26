# Gateway rate limiting

The Express Gateway uses one Redis quota store for all replicas. The previous `express-rate-limit` setup kept two counters per process. It allowed 600 requests per IP per 15 minutes and shared a stricter 20-request window across login, registration and password changes. Each process restart cleared its counters. Health routes and CORS preflights were served before those limits.

## Request path and identity

1. Express handles health endpoints and CORS preflights. For application traffic, the Gateway validates JWT signature and claims locally, then applies an IP quota before calling Auth. Requests with a missing or invalid bearer token share the anonymous quota. A valid signature qualifies for the higher ingress quota, even if Auth later rejects the session.
2. Auth verifies session version and account state. The Gateway clears caller-supplied identity headers and injects the verified user ID, role and internal secret on the trusted path.
3. Authenticated requests consume the category quota for that user ID before proxying. Different tokens and IPs for the same verified user share the quota. Public credential and session routes use their respective IP quotas. The Gateway preserves request bodies as streams.

The default IP is the immediate peer. `GATEWAY_TRUSTED_PROXIES` optionally lists explicit trusted IP addresses or CIDRs. Enable it only when direct access to the Gateway is restricted and those proxies overwrite or append to forwarded addresses using a trusted ingress configuration. IPv6 addresses use a `/56` bucket, and IPv4-mapped addresses use their IPv4 value. Next currently calls the Gateway server-side without forwarding a verified browser IP, so IP quotas see the Next peer for those requests. Size ingress and session quotas for that shared traffic and keep the credential quota in mind when provisioning the login path.

## Policies and defaults

| Policy | Actor | Routes | Limit / window |
| --- | --- | --- | --- |
| `CREDENTIALS` | IP | `POST /api/auth/login`, `/api/auth/register` | 20 / 15 min |
| `SESSION` | IP | `POST /api/auth/session`, `/api/auth/refresh`, `/api/auth/logout` | 3,000 / 1 min |
| `ANONYMOUS` | IP | Other application requests with no validly signed bearer token | 120 / 1 min |
| `INGRESS` | IP | Other application requests with a validly signed bearer token, before session verification | 3,000 / 1 min |
| `GENERAL` | Verified user ID | Remaining authenticated routes, including normal reads, activity, notifications and ordinary writes | 600 / 15 min |
| `PASSWORD` | Verified user ID | `PATCH /api/users/me/password` | 20 / 15 min |
| `UPLOAD` | Verified user ID | Study-work `PUT`, workspace scan and source `PUT`, educational-resource creation, inspection or file replacement, and chapter-material creation or update | 30 / 1 min |
| `EXPENSIVE` | Verified user ID | Photo recognition, pochette PDF compilation, workspace scan confirmation, processing, problem extraction and export enqueue, resource conversion retry, and classical-problem listing | 20 / 1 min |

The application limits cover the Gateway prefixes `/api/auth`, `/api/users`, `/api/catalog`, `/api/exams`, `/api/analytics`, `/api/contact` and `/api/qcm`, including requests ultimately rejected by authentication or routing. Health probes use a dedicated key for the Redis readiness check. Admission is counted even if a downstream service later rejects the request. Allowed requests may consume an IP quota and a verified user quota. A request consumes at most one quota per stage.

## Store and atomicity

Redis 7 was already in the active backend Compose stack. An in-process store cannot share counters. PostgreSQL could provide transactionally correct counters, but would add contention and high-churn quota writes to the application database on every request. Redis directly supports expiration and atomic execution without a new service or broker. [Redis rate-limit patterns](https://redis.io/docs/latest/develop/use-cases/rate-limiter/)

Each Redis key is scoped by environment namespace, policy and an HMAC of the actor using the Gateway’s shared internal secret. The Redis script creates the counter with a TTL on first use, checks the cap and increments eligible requests as one atomic operation. Rejections leave the counter and expiration intact. Window timing and remaining lifetime come from Redis, so Gateway clock skew and restarts do not affect the quota. Fixed windows allow a boundary burst across adjacent windows. [Redis atomic increment and expiration](https://redis.io/docs/latest/commands/incr/#pattern-rate-limiter)

## Responses and failure strategy

- At quota exhaustion the Gateway returns HTTP 429, `{error:"RATE_LIMITED",message}` and `Retry-After` in whole seconds, rounded up from the remaining TTL. It does not send quota limits, remaining counts, keys or actor fingerprints.
- When Redis is unavailable, overloaded or times out, application traffic fails closed with HTTP 503, `{error:"RATE_LIMIT_UNAVAILABLE",message}` and `Retry-After: 1`. The request does not reach Auth or the upstream service if the first quota check fails. The Redis client bounds pending commands, disables the offline command queue and reconnects in the background. A timed-out write may have landed in Redis and is not retried by the Gateway. [Node Redis production guidance](https://redis.io/docs/latest/develop/clients/nodejs/produsage/)
- Liveness stays available. Readiness requires Auth and the shared quota store. The quota check uses the real counter script with a short-lived reserved key and a five-second cached health result. Only protected health details include `dependencies.redis`. Redis failures in live traffic are evaluated immediately regardless of the health cache. See the [Gateway health contracts](../architecture/GATEWAY_HEALTH.md).

These response headers describe the direct Gateway contract. Next’s browser-facing adapters own their response headers and session-error mapping.

## Configuration and deployment

Start local dependencies with `docker compose up -d postgres redis` from `backend/`. Set these options in the Gateway environment or `backend/.env`.

| Environment variable | Purpose |
| --- | --- |
| `REDIS_URL` | Shared writable standalone Redis or managed primary endpoint. Defaults to `redis://127.0.0.1:6379`. Use `rediss://` where TLS is required. |
| `RATE_LIMIT_NAMESPACE` | Environment isolation. Defaults to `nexora` and accepts 1–64 letters, digits, underscores or hyphens. |
| `RATE_LIMIT_REDIS_TIMEOUT_MS` | Deadline per Redis command, 1–5,000 ms. Defaults to 250 ms. |
| `RATE_LIMIT_<POLICY>_MAX` | Request count per window for the policy named in the table, 1–1,000,000. |
| `RATE_LIMIT_<POLICY>_WINDOW_MS` | Window duration in milliseconds for that policy, 1–86,400,000. |
| `GATEWAY_TRUSTED_PROXIES` | Optional comma-separated IP addresses or CIDRs. Empty by default. |

Deploy all replicas with the same Redis endpoint/database, namespace, policies and `INTERNAL_SECRET`. Rotating the secret changes the actor keys. Configure Redis access for the namespace keys and the commands `EVAL`, `GET`, `SET`, `PTTL`, `INCR`, and `PING`. Keep Redis private, set memory capacity to avoid quota-key eviction and use durability and failover appropriate to the deployment. The existing local Compose Redis keeps ephemeral state. If Redis loses its data, windows restart. Roll out the Redis configuration before introducing Gateway replicas that depend on it. Smoke-test both an admitted request and a rejected request against the deployment.

## Verification

Run `npm test -w gateway` from `backend/` for routing, failure, forwarded-address and actor/category tests. For the Redis integration, start a disposable Redis 7 instance on loopback and set `RATE_LIMIT_TEST_REDIS_URL` before running the same command. The integration creates two Gateway listeners with independent Redis connections, sends concurrent requests, recreates one listener and store, and verifies expiration and quota sharing. A local TCP relay drops a Redis reply to exercise the command deadline and confirm that a possibly committed charge is retained.

To rehearse an outage locally, stop only the development Redis service with `docker compose stop redis`. Check that a business request returns 503, `/api/health/live` returns 200, and `/api/health/ready` returns 503 after the cached sample expires. Restart Redis with `docker compose start redis` and verify that the application and readiness recover.
