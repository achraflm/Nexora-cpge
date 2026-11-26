# Testing

From the repository root, after installing backend and frontend dependencies and generating Prisma clients, run the following.

```powershell
npm --prefix backend run typecheck
npm --prefix backend test
npm --prefix frontend run typecheck
npm --prefix frontend test
node --test backend/document-processor/test/*.test.mjs
Set-Location frontend
node --import ../backend/node_modules/tsx/dist/loader.mjs --test tests/workspace-reader.test.tsx tests/workspace-upload.test.ts tests/pochette-navigation.test.ts
Set-Location ..
```

The unit tests cover folder input, update semantics, upload file types and ordering, crop bounds, block order and job leases. The Express HTTP test uses an actual service router over a local socket and substitutes only the database lookup. It verifies the gateway boundary, role, ownership, privacy headers and request errors. The processor tests use two real CPGE PDFs, real generated photo and crop pixels, TSV parsing, HTML math rendering and ZIP signatures. Reader tests cover academic context, headings, tables, confidence indicators and lazy figure URLs. Upload selection tests cover PDF and photo compatibility, empty files, size limits and recovery after removing an invalid file.

The backend end-to-end script requires an empty, disposable database named `nexora_workspace_test` or beginning with that name, initialized with the exam Prisma schema, and the local processor image. Use a separate worker-free database for this check. It creates and removes only its own test records.

```powershell
$env:DIGITAL_TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5434/nexora_workspace_test?schema=exam'
npm --prefix backend run documents:integration -w exam-submission-service
```

The end-to-end script covers private folder creation, archive, original preservation, job cancellation and retry, page generation, cross-user denial, stale version rejection, linked problem extraction and all three download formats. It also tests the compiled PDF signature. In a browser, use two disposable student accounts to repeat the same flow and verify login, context links, mobile reading, unsaved edits and separate private histories.

The local application returned the documents workspace after authenticating with the demo account. A disposable PostgreSQL and Docker run passed PDF and photo recognition, validation and all three exports. Set `DIGITAL_TEST_HANDWRITTEN_COURSE` and `DIGITAL_TEST_SCANNED_PDF` to exercise the native branches with reviewed inputs. The benchmark instructions and resource measurements are in [Evaluation report](EVALUATION_REPORT.md).

| Executed check | Result |
| --- | --- |
| Backend tests | 41 passed, including the workspace HTTP test. |
| Existing frontend tests | 3 passed. |
| Processor tests | 9 passed on the local processor runtime. |
| TypeScript and schema | Backend and frontend type checks passed. The additional document type is available in the local schema. |
| Database and isolated compilation | Passed with local PostgreSQL and the Docker compiler on the printed PDF, manuscript image and scanned PDF. |
