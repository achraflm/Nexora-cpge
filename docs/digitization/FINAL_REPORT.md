# Digital Document Workspace implementation report

The workspace extends the active exam service. It reuses the student session and gateway, the course and problem contexts, the existing PDF.js and KaTeX libraries, and the established pattern for private written material. See the [initial architecture audit](INITIAL_AUDIT.md).

| Deliverable | Result |
| --- | --- |
| Application | The student navigation opens a private workspace with folders, four document types, upload and job status, original comparison, editing, reading and exports. Course, TD, concours and classical-problem screens provide entry points. |
| Backend and data | The exam workspace adds six tables and four enums with additive SQL. PostgreSQL stores private originals, previews, versions and leased jobs. A separate worker claims jobs and invokes the isolated processor. [Data model](DATA_MODEL.md) |
| API | Folder, document, source, page, review, job, export and problem extraction handlers are routed through Next and the existing gateway. [HTTP contract](ARCHITECTURE.md#http-contract) |
| Recognition | PDF.js extraction and deterministic layout heuristics are active. The Tesseract printed PDF scan and photo adapter is opt-in and unqualified for CPGE use. Advanced handwriting, mathematical recognition and table detection require labelled evaluation. [Recognition](AI_PIPELINE.md) |
| Figures | Automatic embedded-image regions, nearby captions, manual normalized crops, thumbnails, lazy web display and true exported crops. Vectorization remains a candidate. [Figures](FIGURES.md) |
| Exports | Validated content generates a source ZIP and self-contained HTML. Isolated XeLaTeX compilation is configured for PDF. [Export and compilation](EXPORT_AND_COMPILATION.md) |
| Verification | 51 automated tests passed, along with TypeScript checks and exam Prisma schema validation. The running app rendered the login screen and protected the workspace route. Live PostgreSQL and Docker were unavailable from this session. [Testing](TESTING.md) |

The next release gate is a successful run of the disposable-database integration suite, including PDF compilation and two-user isolation, followed by a representative benchmark for printed OCR, handwriting, formula recognition and diagram recall. The [implementation status](IMPLEMENTATION_STATUS.md) lists the remaining gaps by capability.
