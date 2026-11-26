# Implementation status

| Capability | State | Verification and limits |
| --- | --- | --- |
| Folders, metadata, filtering and contextual entry points | Implemented in code | Input and context tests. Live persistence awaits PostgreSQL. |
| Original upload, status, cancellation and retry | Implemented in code | Signature, ownership and queue-state checks. The combined PostgreSQL and Docker flow remains unverified. |
| PDF content extraction | Implemented and exercised | PDF.js extracted text, questions and image regions from 12 pages across two CPGE papers. Layout uses heuristics, especially for multiple columns, mathematical glyphs and unusual headings. |
| Printed-image OCR | Optional adapter | Tesseract TSV parser tested. Inference needs a representative evaluation and is disabled by default. |
| Handwriting, automatic mathematical LaTeX, and table detection | Adapters implemented, inference pending | Pix2Text runs locally in the document processor when configured. Mathpix is available with credentials and consent. Handwritten CPGE recognition needs runtime and accuracy verification. |
| Original comparison, correction, validation and reader | Implemented in code | Reader markup and the unauthenticated route were exercised. Authenticated browser workflow awaits PostgreSQL. |
| Figures and thumbnails | Partial | Embedded PDF raster regions, captions, adjusted manual crops, thumbnails, lazy web display and real export crops. Automatic scan and vector diagram detection is pending. |
| Optional vectorization | Investigated | Candidate evaluation described in the figure guide. No vectorization code is active. |
| Problem navigation and extraction | Implemented in code | Heading navigation and extraction rules tested. Extraction against the real database is in the pending integration suite. |
| LaTeX ZIP and offline HTML | Implemented and tested in the processor | Real figure crop and MathML verified. Download through the full application awaits integration. |
| Compiled PDF | Implemented, runtime pending | LaTeX source checked. XeLaTeX execution inside the requested Docker boundary remains unverified. |

The application is reachable locally at [Nexora](http://localhost:3000/login). PostgreSQL access and the Docker processor build are needed to exercise the authenticated feature end to end.
