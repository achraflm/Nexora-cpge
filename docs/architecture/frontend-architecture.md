# Frontend Architecture

## 1. Technology Stack

- **Framework**: Next.js 16 (App Router) with React 19 and TypeScript 5.7
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`), custom workspace stylesheets (`app/documents/workspace.css`, `components/pochette-sheet.css`)
- **Mathematical Rendering**: KaTeX (`katex 0.19.0`) via `MathFormula.tsx` and `MathText.tsx`
- **PDF Viewing**: PDF.js (`pdfjs-dist 6.5.438`) with local WASM/worker assets copied to `public/pdfjs/` by `scripts/copy-pdfjs-assets.mjs`
- **Icons & Motion**: `lucide-react`, `@phosphor-icons/react`, `framer-motion`

## 2. Directory Organization

```
frontend/
├── app/
│   ├── api/                        # Next.js BFF Route Handlers (cookie auth & Gateway proxy)
│   │   ├── auth/[action]/          # Login, register, refresh, logout, session
│   │   ├── digital-workspace/      # Streaming proxy for folders, documents, scans, exports
│   │   ├── study-work/             # Student written copy & photo attachment proxy
│   │   ├── image-to-latex/         # Legacy/direct recognition proxy
│   │   ├── resources/              # Published course/TD resource streaming proxy
│   │   ├── classical-problems/     # Classical CPGE library proxy
│   │   ├── analytics/              # Dashboard & streak proxy
│   │   ├── contact/                # Support tickets & errata proxy
│   │   └── users/                  # Profile & admin user management proxy
│   ├── documents/                  # Digital Document Workspace routes (/documents, /documents/[id])
│   ├── pochettes/                  # Revision folders & printed copy view (/pochettes, /pochettes/copie)
│   ├── admin/                      # Admin back-office (accounts, resources, classical library)
│   ├── parametres/                 # Student profile & password settings
│   ├── login/ & signup/            # Authentication pages
│   └── page.tsx                    # Main student dashboard & course/TD/concours shell
├── components/
│   ├── digital-workspace/          # Feature module: DocumentWorkspace, DocumentReader, ReviewEditor, UploadSources, WorkspaceDashboard
│   ├── document-studio/            # Feature module: DocumentStudio, PdfPageView, StudioSidebar, StudioToolbar, pdf-engine
│   ├── ui/                         # Shared UI primitives (button, border-beam, glass-folder-cards, streak-badge)
│   └── *.tsx                       # Domain feature components (PochetteScan, ClassicalLibrary, CourseExerciseQcmDoubleMode, AdminBackOffice, TicketInbox, etc.)
├── lib/                            # API clients, domain helpers, local storage adapters, auth utilities
├── public/                         # Static PDFs (annales, classiques), PDF.js runtime assets, images
└── tests/                          # Node/TSX unit & SSR component tests
```

## 3. Key Frontend Architectural Patterns

### 3.1 Backend-for-Frontend (BFF) Cookie Proxy
- Browser JavaScript never handles raw JWT secrets or long-lived refresh tokens.
- `frontend/lib/server-auth.ts` stores `accessToken` and `refreshToken` in `HttpOnly; SameSite=Lax` cookies (`Secure` in production HTTPS).
- All state-changing BFF routes verify `Origin` / `Referer` via `frontend/lib/api-request.ts` (`assertSameOrigin`) to prevent CSRF.

### 3.2 Digital Document Workspace & Review Loop
- `DocumentWorkspace.tsx` orchestrates document state, version history, polling for `QUEUED` / `RUNNING` jobs, and triggering PDF/LaTeX/HTML exports.
- `DocumentReader.tsx` renders multi-section, two-column, and inline text+equation layouts using `frontend/lib/document-lines.ts` (`readingSections`, `lineBounds`).
- `ReviewEditor.tsx` provides side-by-side comparison of the original page image (`SourcePreview`), region crop (`FigureCrop`), calibrated confidence percentage, uncertainty reason (`uncertaintyReason`), editable LaTeX textarea, and 1-click alternative formula readings.

### 3.3 Safe Mathematical Rendering
- `MathFormula.tsx` renders LaTeX with KaTeX in `trust: false` mode (blocking `\href`, `\url`, and HTML injection) with graceful text fallback when editing drafts.
- Validated exports remain strictly checked before confirmation and PDF compilation.
