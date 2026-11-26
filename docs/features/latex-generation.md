# Feature: LaTeX Generation, Validation & Sandboxed Compilation

## A. Overview
Converts validated `DigitalBlock[]` trees into clean, compilable XeLaTeX documents, compiled PDFs, ZIP source archives (with cropped raster figures), and standalone offline HTML files with embedded KaTeX rendering.

## B. Architecture & Key Files
- **`backend/document-processor/clean-math.mjs`**: Strips invisible Unicode control characters, normalizes non-breaking spaces, fixes spaced commands (`\ frac` $\to$ `\frac`), and closes unbalanced trailing braces.
- **`backend/document-processor/equation.mjs`**: Strict KaTeX validator (`equationIssue`, `safeEquation`, `repairEquationSyntax`) enforcing an explicit allowlist of ~140 safe mathematical commands and rejecting empty arguments, raw `%`/`#`/`$`, and dangerous TeX primitives.
- **`backend/document-processor/exports.mjs`**: Generates:
  - **XeLaTeX (`buildLatex`)**: Escapes all student prose (`\`, `{`, `}`, `$`, `%`, `#`, `_`, `^`, `~`, `&`), emits semantic environments (`\section*`, `\subsection*`, `\begin{multicols}{2}`, inline `$...$` vs display `\[...\]`, `tabular`, `\includegraphics`), and embeds figure crops safely.
  - **Offline HTML (`buildOfflineHtml`)**: Renders math via KaTeX (`trust: false`), escapes HTML entities, and inlines base64 JPEG crops.
- **`backend/document-processor/zip.mjs`**: Packages `.tex` source and cropped figure assets into a downloadable ZIP archive.
- **`backend/document-processor/Dockerfile` & `runtime.mjs`**: Executes `xelatex --no-shell-escape --interaction=nonstopmode` inside an isolated non-root container with `--network=none` and `--read-only`.

## C. Security Guarantees (TeX Injection Protection)
1. **Command Allowlist**: Only mathematical macros explicitly listed in `equation.mjs` are accepted; `\write18`, `\input`, `\include`, `\openin`, `\catcode`, and `\def` are blocked at validation time.
2. **Prose Escaping**: Every non-equation block is escaped character-by-character before insertion into `.tex`.
3. **Container Isolation**: Even in the event of a parser edge case, `xelatex` runs without shell-escape, without network access, and with a read-only root filesystem.

## D. Testing
- Executed via `node --test backend/document-processor/test/processor.test.mjs` (8 tests verifying two-column inline math, figure captions, hyperbolic functions, brace repair, PDF extraction, offline HTML escaping, and TeX injection protection).
- **Status**: **Fully implemented**.
