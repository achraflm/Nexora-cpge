# Initial audit

The active application is Next.js 16, an Express gateway and six Express services backed by separate PostgreSQL schemas. The NestJS `document-processing` workspace is a foundation outside the active request path.

| Area | Existing implementation | Reuse and gap |
| --- | --- | --- |
| Identity | Next session cookie, gateway JWT and session-version check, service-side identity and role middleware | Keep the same chain. Every private operation needs an owner predicate, including file reads and exports. |
| Courses and TDs | Catalogue subjects, chapters, lessons, exercises, chapter materials and external resources. Readers already carry IDs such as chapter slugs, UUIDs and source URLs. | Carry those references as context. The catalogue remains responsible for academic content. |
| Concours and problems | Public concours manifests drive the reader. Prisma models formal exams and sessions, and the catalogue owns classical problems. Formal exam routes are mostly reserved. | Preserve the manifest entry ID or the classical problem ID. Problem extraction belongs to a personal document, independent of the public catalogue. |
| Written work | Exam service `StudyWork` stores one LaTeX answer and optional photo per user and resource. Next has a single-image LaTeX route with no configured provider in the repository. | Preserve both contracts. Add workspace versions, multi-page sources and processing jobs alongside `StudyWork`. |
| Folders | `PochettesWorkspace` stores revision notes in browser storage. | Add private server-owned folders for digitized documents and link to them from existing screens. |
| Reading | Document Studio and PDF.js handle official PDF reading. KaTeX already renders formulas. | Use a structured reader for personal pages and reuse PDF.js in the isolated processor. |
| Storage and jobs | Catalogue uses a private filesystem and resource-conversion jobs. Photos of personal copies already use PostgreSQL bytes. Compose offers local Redis and MinIO. | Use bounded PostgreSQL bytes for the first workspace release. Use a separate worker process with durable jobs in the existing exam schema. |
| Testing | Node test runner, TypeScript checks and named-pipe HTTP coverage already exist. | Extend those seams. Docker and PostgreSQL were unavailable at discovery. The local JavaScript dependencies include PDF.js and its native canvas package. |

Project instructions reviewed include the digitization instructions, the frontend Next.js instructions, and the local design, debugging and verification guidance. The architecture, API, data, business logic and frontend guides from the previous audit describe the existing request path. This document records discovery before implementation.
