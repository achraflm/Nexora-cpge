# Feature: Digital Document Workspace

## A. Overview
The **Digital Document Workspace** allows CPGE students to upload handwritten TD solutions, course notes, problem sheets, or PDFs, automatically digitize them into structured blocks (headings, prose, LaTeX equations, tables, figures), review and correct uncertain regions side-by-side with the original image, organize documents in named folders, and export compiled PDFs, LaTeX ZIP packages, or offline HTML.

## B. Architecture & Ownership
- **Frontend**: `frontend/app/documents/`, `frontend/components/digital-workspace/{WorkspaceDashboard,DocumentWorkspace,DocumentReader,ReviewEditor,UploadSources}.tsx`, `frontend/components/PochetteScan.tsx`, `frontend/lib/digital-workspace.ts`, `frontend/lib/document-lines.ts`.
- **Shared Contracts**: `shared/digitization/contracts.ts` (`DigitalBlock`, `blockKinds`, `needsRecognitionReview`, `folderSuggestion`).
- **Backend**: `backend/services/exam-submission-service/src/workspace/{routes,service,domain,jobs,worker,cv-scan,processor}.ts`.

## C. Data Flow

```mermaid
sequenceDiagram
  actor Student
  participant UI as Next.js Workspace UI
  participant BFF as /app/api/digital-workspace
  participant Exam as exam-submission-service
  participant DB as PostgreSQL (exam)
  participant Worker as workspace/worker.ts
  participant CV as Nexora Next Vision

  Student->>UI: Upload photo(s) or PDF
  UI->>BFF: PUT /documents/:id/source (multipart)
  BFF->>Exam: Forward stream + JWT headers
  Exam->>DB: Store DigitalOriginal + queue DigitalJob(PROCESS, cv)
  Worker->>DB: Atomic claimJob() lease
  Worker->>CV: Execute cv_scan.py (ONNX Runtime)
  CV-->>Worker: Ordered blocks + bounds + confidence + alternatives
  Worker->>DB: Create DigitalVersion(DRAFT) + DigitalPage previews
  UI->>BFF: Poll GET /documents/:id -> display ReviewEditor
  Student->>UI: Inspect flagged crops, edit LaTeX, validate
  UI->>BFF: POST /documents/:id/versions (validate: true)
  Exam->>DB: Create DigitalVersion(VALIDATED) + update StudyWork
```

## D. Key Invariants & Business Rules
1. **Strict Ownership**: Every folder, document, page, and export route is scoped to `(ownerId, id)` from the verified JWT.
2. **Mandatory Human Review Gate**: A draft containing any block with `confidence < 0.80` (`needsRecognitionReview`) or any processor `warnings` cannot be validated unless the student explicitly confirms review (`reviewed: true`) or edits the block.
3. **Strict Equation Validation on Confirmation**: `confirmScan` / `saveVersion` rejects invalid LaTeX (`!safeEquation(block.text)`) with HTTP `400`, leaving the draft and original image intact for editing.
4. **Version Immutability**: Each automatic scan, manual edit, or confirmation creates a new sequential `DigitalVersion` (`DRAFT` $\to$ `CORRECTED` $\to$ `VALIDATED`).

## E. Testing & Limitations
- **Tests**: `backend/services/exam-submission-service/src/workspace/scans.test.ts` (22 tests), `frontend/tests/workspace-reader.test.tsx` (14 tests).
- **Status**: **Fully implemented**.
