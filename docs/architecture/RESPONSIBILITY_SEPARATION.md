# Responsibility separation

This audit covers the active Next.js App Router frontend and Express/Prisma backend. The first pass targets the contact and classical-problem workflows and the student course screen. These boundaries have existing callers and provide useful places to verify behavior before extracting more modules.

## Audit

| Area | Responsibility conflict | Refactoring priority |
| --- | --- | --- |
| `admin-contact-service/src/tickets.ts` | One Express module validates input, scopes access, constructs Prisma queries, manages two pagination schemes, transitions statuses and couples replies to notifications. HTTP changes risk changing authorization or transactions. | First pass. Characterize the HTTP contract, separate persistence and use cases, and keep the route adapter small. |
| `catalog-course-service/src/classical-problems.ts` | Publication stages, optimistic revisions, local file checks, student redaction and transactional completion tracking sit inside route handlers. Some helpers accept `any` and depend on Express request objects. | First pass. Move application operations and type the Prisma rows. Keep existing policy functions and PDF delivery semantics. |
| `CourseExerciseQcmDoubleMode.tsx` | Around 4,600 lines combine fallback data, data loading, exercise ratings and navigation across courses, TDs and annales. The published-course client depends on types from the screen. | First pass. Extract static data, course types, stateful hooks and the exercise card. Keep navigation at the screen boundary. |
| `TicketInbox.tsx` | One module implements API calls, polling, list filters, ticket creation, thread pagination, read receipts and two views. Polling lifecycle and network failures are difficult to follow alongside markup. | First pass. Share the contact API client and polling hook across two views and isolate conversation state. |
| `AdminBackOffice.tsx` and `ConcoursPdfExamViewer.tsx` | The admin screen combines navigation, demo content, publication forms and previews. The exam viewer combines document delivery, exam timing and multiple layouts. Extracting them requires separate verification of the editor, exam timing and embedded viewer paths. | Follow-up slices. Start with the admin annales tab and characterize the exam phase transitions. |
| Workspace routes and `workspace/service.ts` | The long workspace service spans folders, document ownership, scan state, queued jobs and artifacts. Most routes already delegate. A few still coordinate recognition limits or processor calls. | Keep the current separation for this pass. Split scan/job and storage use cases after covering ownership, leases and file limits. |
| Duplicated validation and rules | Contact repeats the UUID, ticket projection and counterpart-role rules. Several Next proxies repeat origin and body checks but currently differ in order, encoding, byte limits and error mapping. Classical attachment checks reuse a resource/revision condition while responding differently on invalid data. | Consolidate identical rules in the affected features. Keep the distinct proxy boundaries and error precedence. |

## Contracts captured before extraction

Next is the browser-facing adapter. Its cookie-session checks, mutation origin validation, route allowlists, limits and gateway timeout behavior remain the contract. The Gateway validates the access token and current session and forwards the verified role and user ID using the internal secret. Express checks both the internal secret and the role. The tables below use paths relative to the Gateway `/api` prefix. See the [HTTP contracts](../api/API_DOCUMENTATION.md).

### Contact

`TicketInbox` uses the Next `/api/contact/*` proxy. The proxy exposes GET, POST and PATCH, allows at most four alphanumeric or hyphenated path segments and bounds writes to 48,000 bytes. `GET /api/contact/admin/directory` returns student `{id,name}` entries assembled from the admin Auth directory. This route is handled by Next. The contact proxy forwards the remaining responses as JSON with `Cache-Control: private, no-store`.

| Express path | Input and access | Output |
| --- | --- | --- |
| `POST /contact/tickets` | Student. `{title, category, description, targetEntityRef?}`. Category accepts `TECHNICAL_PROBLEM` as an alias for `TECHNICAL_ISSUE`. | 201 `{id}`. Creation includes the first student message. |
| `GET /contact/tickets/mine` and `GET /contact/admin/tickets` | Session required. The admin prefix requires admin. Optional `category,status,q,studentId,date,page`. Student lists are always owner-scoped. | 200 `{items,count,pageSize}` with 20 rows per page, latest message preview and unread counterpart count. |
| `GET /contact/admin/tickets/statistics` | Admin. | 200 `{counts:{OPEN,IN_PROGRESS,RESOLVED},recent:[{id,title,createdAt}]}` with at most five recent entries. |
| `GET /contact/tickets/:id` and its admin alias | UUID. Students only see their own tickets. | 200 ticket without the legacy `messageBody`, `adminReply` and `repliedBy` fields. |
| `GET /contact/tickets/:id/messages` and its admin alias | UUID and optional UUID `before` from the same thread. Ticket visibility is checked before cursor validation. | 200 `{before,messages}`. Up to 50 messages, returned oldest first. `before` is null or the oldest returned ID for the next page. |
| `POST /contact/tickets/:id/messages` and its admin alias | `{text}`. Same ticket visibility. | 201 message. Admin replies create one notification. Resolved tickets return 409. |
| `PATCH /contact/tickets/:id/read` and its admin alias | `{through}` names a message in the visible thread. | 200 `{ok:true}`. Marks the counterpart’s messages through the cursor. Student reads also clear notifications through the message timestamp. |
| `PATCH /contact/admin/tickets/:id/status` | Admin. `{status}`. Allows `OPEN → IN_PROGRESS → RESOLVED` and an identical-status replay. | 200 updated or unchanged ticket. Invalid transitions and conflicting writes return 409. |
| `GET /contact/notifications`, `PATCH /contact/notifications/:id/read` | Session required. Owner-scoped notification queries. | 200 `{items,unread}` or `{ok:true}`. |

Express uses 400 for invalid inputs, 401 for a missing verified identity, 403 for forbidden roles and contact deletion, and 404 for invisible tickets, foreign cursors or missing notifications. Application errors use `{error,message}` and validation can include `details`. Next-origin and availability errors retain their own `{message}` body.

### Classical problems and courses

`ClassicalLibrary` and `ClassicalLibraryAdmin` use the Next `/api/classical-problems` adapter. Successful PDFs are served inline with existing framing and content-type headers. The list accepts `subject,level,track,chapter,difficulty,type,q,correction,personal,state` and responds with `{problems,total,limit}`. Detail returns the corresponding problem DTO with `correctionAvailable` and personal `progress`. Students receive only currently readable published records. Admin can inspect unpublished records and review history. `GET /:id/document/:kind` streams a PDF for `statement` or `correction` subject to rights, verification and resource revision.

Admin creation takes the `problemInput` schema and returns 201. Admin `PATCH /:id` takes `{revision,problem}` and admin `POST /:id/review` takes `{revision,state,note}`. Each returns the updated problem. Admin `GET /:id/reviews` returns the review list. Student `PUT /:id/progress` accepts `progressInput` and returns the saved progress. It checks readability before parsing the body and records completion in the progress transaction. Invalid filters, UUIDs, bodies or publication stages give 400. Wrong role or a prohibited local document gives 403. Hidden or unavailable resources give 404. A stale revision or changed attachment gives 409.

The course screen consumes `GET /api/study` through `getPublishedCourses` and sends a rating to `POST /api/study?exercise=<uuid>` with `{requestId,resolutionStatus,hintUsed,usedMode}`. The student-only write returns 204. Invalid input returns 400, an unavailable exercise returns 404, and a reused request ID with a different rating payload returns 409. The same pending request ID is retained for a retry. Course or exercise PDF metadata and dashboard document links keep their existing formats.

## Layers and request flow

1. **Pages and screens** select views, route between features and render state. Feature components render a ticket conversation or course section. Hooks own polling, form-operation state and request cleanup.
2. **Browser API clients** serialize requests to same-origin Next routes and decode transport responses. Feature DTOs describe the wire data. Course view types and fallback fixtures are independent of the screen component.
3. **Next route handlers and Gateway** adapt sessions, authorize gateway access, and forward transport requests. They preserve caller-specific response headers, parsing limits and error mapping.
4. **Express routes and controllers** bind methods and paths, parse inputs, call application operations and choose response status, body and transport headers. Small controllers can live in their route module.
5. **Application services** enforce use-case rules, run transactional sequences and return response data. Domain policy helpers own repeated rules such as publication transitions. Contact queries and DB writes use a named Prisma repository. The classics service keeps its existing Prisma transactions and file checks behind typed application operations.
6. **Persistence and storage** use the service’s generated Prisma client and existing file storage helpers. Application operations receive typed IDs and the verified actor, so persistence and policy can be exercised without building an Express request.

An admin reply flows from `ContactConversation` through `useContactConversation` and `contact-client.ts` into the existing Next proxy. Express validates the body and calls `replyToTicket`. The contact repository uses the same Prisma transaction to verify the ticket, record the reply and insert its notification. Next forwards the original 201 response. The hook refreshes the thread and its list preview.

An exercise rating flows from `ExercisePracticeCard` through `useExercisePractice` and `published-courses.ts` into `/api/study`. The hook retains the pending request ID, while the existing catalog transaction owns idempotency and activity persistence. `study-catalog.ts` holds the fallback material and `course-types.ts` gives the API client its view types.

## Verification

The contact and classical-problem integrations were run against PostgreSQL before and after extraction. For contact, configure `CONTACT_DATABASE_URL` for the `contact` schema of a disposable local database named `nexora_responsibilities_test`. From `backend/`, run `npm run db:migrate -w admin-contact-service` and `npm run contact:integration -w admin-contact-service`. The suite covers validation and visibility precedence, role checks, stable cursor pagination, notification ownership, status transitions and the reply/read endpoints.

The classical integration runs with `node --import tsx services/catalog-course-service/test/classical.integration.ts` from `backend/`. Point `CATALOG_DATABASE_URL` and `RESOURCE_STORAGE_ROOT` at disposable fixtures and seed a `CHEM` subject. It covers publication transitions, stale revisions, redaction, PDF integrity and private progress, including repeated and concurrent completions. Use `npm test` and `npm run typecheck` in both workspaces and `npm run build` in `frontend/` for the wider regression checks.
