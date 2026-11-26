# Refactoring & Cleanup Report

**Date**: November 2026

## 1. Removed Files & Directories (Verified Zero References)

| Item | Type | Lines / Count | Reason for Removal |
| :--- | :---: | :---: | :--- |
| `pip-build-tracker-*`, `pip-ephem-wheel-cache-*`, `pip-install-*`, `pip-metadata-*`, `pip-unpack-*` | Root Temp Dirs | 75 directories | Untracked temporary pip extraction leftovers polluting the repository root and consuming disk space. Added `/pip-*/` to `.gitignore`. |
| `frontend/components/ContactAdminTemplate.tsx` | Dead Component | 1,122 lines | 0 references; superseded by `TicketInbox.tsx`. |
| `frontend/components/PersonalWorkspaceModal.tsx` | Dead Component | 963 lines | 0 references; superseded by `components/digital-workspace/` and `PochettesWorkspace.tsx`. |
| `frontend/components/StudentDrawer.tsx` | Dead Component | 1,541 lines | 0 references; superseded by `SettingsPage.tsx` and `UserProfilePopover.tsx`. |
| `frontend/components/ui/demo.tsx` | Demo Stub | 32 lines | 0 references; unused BorderBeam sample. |
| `frontend/components/ui/border-beam-demo.tsx` | Demo Stub | ~30 lines | 0 references; unused UI demo. |
| `frontend/components/ui/glass-folder-cards-demo.tsx` | Demo Stub | ~30 lines | 0 references; unused UI demo. |

## 2. Removed Dependencies
- **`@base-ui/react`** removed from `frontend/package.json` after verifying zero imports across all `.ts`, `.tsx`, `.js`, `.mjs`, and `.css` files.

## 3. Retained Components & Rationale
- **`frontend/components/LegacyStudyWorkDeposit.tsx`**: Retained because it is actively imported by `frontend/app/pochettes/copie/page.tsx`.
- **`@phosphor-icons/react`**: Retained because it is actively imported by 10 production components (`AdminBackOffice.tsx`, `ClassicalLibrary.tsx`, `SettingsPage.tsx`, etc.).
- **`microservices/`**: Retained as an independent NestJS architectural foundation (not part of the active Express runtime).
- **`documentation/` & `docs/rapport/`**: Retained because they contain the project's LaTeX academic report sources and compiled PDFs.
- **`.nexora-vision/cv-models/` & `cv-light-models/`**: Retained so all ONNX weights and backward-compatibility tests remain intact.

## 4. Verification Before & After Cleanup
- `npm --prefix frontend run typecheck`: **0 errors**
- `frontend` workspace & SSR tests: **14/14 passing**
- `npm --prefix backend run typecheck`: **0 errors** across all 8 backend packages
- `npm --prefix backend test`: **54/54 passing**
- `node --test backend/document-processor/test/processor.test.mjs`: **8/8 passing**
- Python CV unit tests (`backend/document-processor/test/*_test.py`): **23 run, 0 failures**
