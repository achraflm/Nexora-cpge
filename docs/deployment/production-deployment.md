# Production Deployment Guide

## 1. Recommended Production Topology

1. **Reverse Proxy / TLS Termination (Nginx / Caddy / Cloudflare)**:
   - Terminates HTTPS and forwards public traffic exclusively to the Next.js frontend (`:3000`).
   - Keep the API Gateway (`:4000`) and all six domain microservices (`4001–4006`) on a private loopback/VPC network — never expose internal service ports publicly.
2. **Frontend Process**:
   - Build with `npm --prefix frontend run build` and serve with `npm --prefix frontend start`.
   - Set `NODE_ENV=production` and `APP_ORIGIN=https://your-domain.example` so HTTP-only cookies enforce the `Secure` attribute.
3. **Backend Processes (Supervised via systemd / PM2 / Docker)**:
   - Run the API Gateway, all six domain services (`npm run start -w <service>`), and at least one `exam-submission-service` document worker (`tsx src/workspace/worker.ts`).
   - Multiple document workers may run concurrently safely because `claimJob()` uses atomic PostgreSQL row leases (`updateManyAndReturn`).
4. **Nexora Next Vision Resource Sizing**:
   - **CPU Worker**: 2+ vCPU, 1.5 GiB RAM per worker (`~680 MiB` peak RSS per active scan), 500 MiB disk for ONNX weights (`DOCUMENT_CV_DEVICE=cpu`, `NEXORA_ORT_INTRA_THREADS=2`).
   - **GPU Worker (Optional)**: CUDA-capable NVIDIA GPU or Windows DirectML GPU (`DOCUMENT_CV_DEVICE=auto`, cuts median page latency from ~14s to ~6.6s).
5. **Backups & Persistence**:
   - Schedule daily `pg_dump` backups of the `nexora` PostgreSQL database (covering all 6 schemas including `DigitalOriginal`, `DigitalVersion`, and `StudyWork`).
   - Back up `RESOURCE_STORAGE_ROOT` if admin-uploaded private resources are enabled.
