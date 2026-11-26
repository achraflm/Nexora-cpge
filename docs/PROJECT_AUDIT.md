# Phase 1 — Complete Project Audit (`PROJECT_AUDIT.md`)

**Date:** 2026-11-21  
**Scope:** End-to-end technical audit of the Nexora CPGE Handwritten-to-LaTeX recognition, reconstruction, and compilation pipeline.  
**Rule Compliance:** Read-only investigation. No recognition code, models, or datasets were modified or deleted during this audit.

---

## 1. Executive Summary

The Nexora CPGE platform already possesses a well-structured web application (Next.js 16 + Express 5 microservices + Prisma 6/PostgreSQL 16), a secure Digital Document Workspace (folders, versioning, side-by-side review UI, region overlays), and a working, security-hardened **LaTeX/HTML/PDF export and XeLaTeX compilation pipeline**.

However, the **Computer Vision recognition stage (`backend/document-processor/cv_scan.py`) is critically broken for handwritten documents**.

To validate this empirically during the audit, we ran the currently configured production recognition pipeline (`cv_scan.py` + `.nexora-vision/cv-light-models`) against the repository's 3-page annotated evaluation manifest (`backend/document-processor/test/regional-reference.json`). The measured results are:

| Metric | Current Active Pipeline (`cv_scan.py`) | Status |
| --- | ---: | --- |
| **Mathematical Exact Match (Raw / Normalized)** | **0 / 8 (0.0%)** | Broken |
| **Mathematical Token Error Rate (TER)** | **152.6%** (`1.5258`) | Broken (severe token hallucinations) |
| **Mathematical Formula Detection Recall (IoU ≥ 0.50)** | **12.5%** (`1 / 8` matched) | Broken (2D equations sliced/dropped) |
| **Handwritten French Text CER** | **100.0%** (`40 / 40` errors) | Broken (missed/misclassified) |
| **Handwritten French Text WER** | **100.0%** (`9 / 9` errors) | Broken |
| **Layout Region Precision / Recall** | **54.2% / 76.5%** | Degraded (11 extra spurious regions) |
| **Region Classification Accuracy** | **53.8%** | Degraded |
| **Complete Page Exact Match** | **0 / 3 (0.0%)** | Broken |
| **Reference Regions Requiring Manual Correction** | **11 / 17 (64.7%)** | Unacceptable manual burden |
| **Peak Memory Consumption (RSS)** | **455.8 MiB** (`477,954,048` bytes) | Lightweight |

Furthermore, `.nexora-vision/`, `tmp/`, `archive/`, and 76 orphaned `pip-*` folders in the workspace root consume **over 8.6 GB of dead/leftover storage** from previous experiments (Ollama LLM blobs, duplicate Python virtual environments, wheel caches, and deleted experimental scripts).

---

## 2. Existing Architecture

### 2.1 High-Level System Architecture

```mermaid
flowchart TD
    subgraph Frontend ["Frontend (Next.js 16 / React 19)"]
        UI1["StudyWorkDeposit / PochetteScan"]
        UI2["Digital Document Workspace (/documents)"]
        UI3["Legacy Photo Route (/api/image-to-latex)"]
    end

    subgraph Backend ["Active Backend (Express 5 + Prisma 6)"]
        GW["API Gateway (:4000)"]
        EXAM["exam-submission-service (:4003)"]
        WORKER["Workspace Worker (src/workspace/worker.ts)"]
        PG[("PostgreSQL 16 (exam schema)")]
    end

    subgraph Processor ["Document Processor (backend/document-processor/)"]
        CV["Python Subprocess: cv_scan.py\n(OpenCV + RapidOCR + RapidLaTeXOCR)"]
        DOCKER["Docker Container: nexora-documents\n(Node 24 + PDF.js + KaTeX + XeLaTeX)"]
    end

    UI1 & UI2 --> GW --> EXAM
    UI3 --> GW --> EXAM
    EXAM <--> PG
    WORKER <--> PG
    EXAM -- "POST /recognition/photo (sync)" --> CV
    WORKER -- "PROCESS job (recognizer='cv')" --> CV
    WORKER -- "PDF rasterization / HTML / LaTeX / XeLaTeX PDF export" --> DOCKER
```

### 2.2 Component Inventory

1. **Backend API & Domain Service (`backend/services/exam-submission-service/src/workspace/`)**:
   - `routes.ts`: Exposes authenticated student endpoints for folders (`/folders`), documents (`/documents`), scans (`PUT/POST/DELETE /documents/:id/scan`), synchronous single-photo recognition (`POST /recognition/photo`), versions (`/versions`), problem extraction (`/problems`), and exports (`/exports`).
   - `service.ts`: Implements transactional ownership locks (`pg_advisory_xact_lock`), per-user storage quotas (512 MiB, 100 documents, 5 concurrent queued jobs), version history (up to 60 versions: `DRAFT`, `CORRECTED`, `VALIDATED`), and KaTeX equation validation prior to confirmation.
   - `jobs.ts` & `worker.ts`: Polls PostgreSQL `digital_jobs` with 125-second leases, 4-second heartbeats, and up to 5 retry attempts. Automatically migrates retired recognizers (`ollama`, `pix2text`, `mathpix`) to `'cv'`.
   - `cv-scan.ts`: Bridges Node.js to Python by spawning `cv_scan.py` via `child_process.execFile` per page (180s timeout, 8 MiB stdout buffer), piping the image via `stdin`, and running `cleanMath()` + `repairEquationSyntax()` on returned `EQUATION` blocks.
   - `processor.ts`: Spawns an isolated, network-disabled, read-only Docker container (`nexora-documents:local` / `nexora-documents:cpu`, 768 MiB RAM limit, 1 CPU, no capabilities) for PDF rasterization (`PDF.js`) and export compilation (`XeLaTeX`).

2. **Recognition & Preprocessing Scripts (`backend/document-processor/`)**:
   - `cv_scan.py` (183 lines): Main entry point for image OCR/MER.
   - `cv_preprocess.py` (200 lines): OpenCV geometry and morphological heuristics (`ink`, `straighten_page_boundary`, `deskew`, `grids`, `formula_line_windows`, `figure_boxes`).
   - `cv_regions.py` (120 lines): Bounding-box normalization, 2-column gutter detection (`gutters`), and row/line grouping (`row_blocks`, `layout_blocks`).
   - `recognition.mjs` & `layout.mjs`: PDF.js text layer and embedded image extractor for digital PDFs.

3. **LaTeX Validation, Reconstruction & Compilation (`backend/document-processor/`)**:
   - `equation.mjs` (60 lines): Validates mathematical expressions against an explicit allowlist of ~145 LaTeX commands and verifies rendering with `katex.renderToString(..., { throwOnError: true, trust: false })`. Also provides `repairEquationSyntax()` for stripping `\( \)` / `\[ \]` wrappers, converting `align` to `aligned`, and closing up to 3 trailing braces.
   - `clean-math.mjs` (12 lines): Strips zero-width spaces, normalizes non-breaking spaces, removes whitespace after `\` before `frac`/`sqrt`/`begin`/`end`, and closes unbalanced braces up to depth 8.
   - `exports.mjs` (294 lines): Reconstructs complete documents from structured `DigitalBlock[]` into:
     - **Self-contained offline HTML5** with MathML (via KaTeX), embedded base64 JPEG figure crops, CSS Grid 2-column layout, and automatic Table of Contents.
     - **LaTeX Source ZIP (`main.tex` + `figures/*.jpg` + `README.txt`)** using `\documentclass[11pt,a4paper]{article}` with `fontspec,amsmath,amssymb,graphicx,multicol`.
     - **Compiled PDF** via `xelatex -no-shell-escape -halt-on-error -interaction=nonstopmode main.tex` with `openin_any=p` and `openout_any=p`.

---

## 3. Root-Cause Analysis: Why Recognition Quality Is Poor

Our forensic investigation of the codebase and `.nexora-vision/` artifacts revealed **seven compounding root causes** across model architecture, segmentation, routing, and runtime design.

### Root Cause 1 — Wrong Mathematical Model Architecture & Training Domain (`RapidLaTeXOCR` / `pix2tex`)
- **What is running:** `cv_scan.py` (lines 92–94) loads `rapid_latex_ocr.LaTeXOCR` using `encoder.onnx` (84.88 MiB), `decoder.onnx` (48.59 MiB), and `image_resizer.onnx` (37.16 MiB) from `.nexora-vision/cv-light-models/`.
- **Why it fails:** Those weights are the ONNX export of **`lukas-blecher/LaTeX-OCR` (`pix2tex`)**, which was trained **exclusively on synthetic printed PDF crops rendered from arXiv with Computer Modern fonts**.
- **Observed failure mode:** It has zero tolerance for handwritten stroke thickness variations, slant, or variable symbol spacing. Moreover, its iterative `image_resizer.onnx` loop predicts target resolution calibrated to printed font sizes; on handwritten crops, it resizes images to degenerate aspect ratios, causing the autoregressive decoder to enter infinite repetition loops (e.g., outputting 30 nested `\sqrt{\frac{\sqrt{...}}}` tokens on `\frac{44467}{38973}` and taking 35–50 seconds per crop, or outputting `\setminus\bigcap\overset{\rightharpoonup\leq}{\sim}\` on `\sqrt{15}`).

### Root Cause 2 — Zero Handwritten Text Recognition (HTR) Model in Active Code
- **What is running:** `cv_scan.py` (lines 69–71) uses `RapidOCR(rec_model_path=models / 'latin_PP-OCRv3_rec_mobile.onnx')`.
- **Why it fails:** `PP-OCRv4_det_mobile` + `latin_PP-OCRv3_rec_mobile` (8.56 MiB) is an ultra-lightweight mobile **scene-text / printed-text** recognizer trained on synthetic printed text strips. It is **not an HTR model**.
- **Observed failure mode:** On cursive or semi-cursive French student handwriting, PP-OCRv3 fails to segment connected characters, misreads French accented letters and mathematical prose (`"Soit"`, `"D'après"`, `"Théorème"`, `"On en déduit"`), and achieves **100% CER / 100% WER** on the handwritten RIMES line in our benchmark test.

### Root Cause 3 — Destructive 1D Morphological Formula Segmentation (`formula_line_windows`)
- **What is running:** `cv_preprocess.py` (lines 136–180) locates formula candidates using horizontal ink projection bands (`np.count_nonzero(strip, axis=1) >= 3`) split whenever vertical gaps exceed `max(4, height * 0.005)`, followed by a hard bounding-box size filter:
  ```python
  if w >= width * .075 and height * .014 <= h <= height * .11:
      yield (left+a+x, start+y, w, h)
  ```
- **Why it fails:**
  1. **Slices 2D math vertically:** Handwritten 2D expressions—fractions (`\frac{A}{B}`), limits (`\lim_{x \to c}`), integrals with bounds (`\int_0^\infty`), sums (`\sum_{n=1}^\infty`), and matrices—naturally contain horizontal whitespace gaps > 0.5% of page height (7.5 px on a 1500 px page) between numerator/fraction bar/denominator or operator/subscript. `formula_line_windows` slices a single 2D equation into 2 or 3 disconnected horizontal strips!
  2. **Dead code for limit re-pairing:** `limit_region_pairs()` was written in `cv_regions.py` (lines 29–46) to glue split `\lim` subscripts back together, **but it is never called anywhere in the codebase**.
  3. **Hard aspect/size filter drops valid equations:** Any formula narrower than `7.5%` of page width (e.g., `x = 2`, `\sqrt{15}`, `u_n`) or taller than `11%` of page height (e.g., multi-line derivations, matrices, tall fractions/integrals) is **silently discarded**! In `regional-reference.json`, 7 out of 8 handwritten equations have `h > 0.11 * height` or get fragmented, resulting in a **12.5% detection recall (1/8)**.

### Root Cause 4 — Flawed Text-vs-Math Routing Heuristic (`cv_scan.py` lines 76–88)
- **What is running:**
  ```python
  for box in formula_line_windows(image, binary, tables):
      nearby = [(text, score) for line, text, score in lines if overlap(line, box) >= .40]
      words = [word for text, _ in nearby for word in WORD.findall(text)]
      symbols = any(MATH_MARK.search(text) for text, _ in nearby)
      if len(words) >= 2 or (words and not symbols):
          continue
      if symbols or not nearby or max(score for _, score in nearby) < .82:
          candidates.append((box, symbols))
  ```
- **Why it fails:**
  1. **Mixed text + math lines are dropped from math recognition:** Because `RapidOCR` (`latin_PP-OCRv3_rec_mobile.onnx`) does not have LaTeX tokens (`\frac`, `\int`, `\sum`) in its character dictionary, it transcribes inline equations as garbage Latin letters without `MATH_MARK` characters. If a line contains two French words (e.g. `"Soit f(x) = ..."` or `"Calculer l'intégrale ..."`), `len(words) >= 2` is true and `symbols` is false, so the formula candidate is skipped.
  2. **Low-confidence handwritten text is misrouted to `RapidLaTeXOCR`:** When `RapidOCR` outputs low confidence (`< 0.82`) or misses a handwritten French line (`not nearby`), `cv_scan.py` sends the handwritten French prose crop to `RapidLaTeXOCR`. Because `RapidLaTeXOCR` always hallucinates LaTeX math symbols (`\frac`, `\alpha`, `_`, `^`) on any ink input, `MATH_MARK.search(formula)` evaluates to `True` (line 100), converting French text or titles into bogus `EQUATION` blocks!

### Root Cause 5 — Hardcoded `0.79` Confidence Forcing Permanent Review Flags
- **What is running:** In `cv_scan.py` line 104:
  ```python
  equations.append((box, block('EQUATION', formula, max(matching, default=.79))))
  ```
  And in `shared/digitization/contracts.ts` line 28:
  ```ts
  export function needsRecognitionReview(block: Pick<DigitalBlock, 'confidence'>) {
    return block.confidence !== undefined && block.confidence < .8
  }
  ```
- **Why it fails:** An equation only gets a confidence `>= 0.80` if `RapidOCR` (a plain-text reader!) produced the *exact same character string* with score `>= 0.88`. For every non-trivial LaTeX formula (`\frac`, `\sqrt`, `\int`, `\lim`, Greek letters, subscripts), `matching` is empty, so its confidence is hardcoded to **`0.79`**, which is strictly less than **`0.80`**. Consequently, **virtually 100% of recognized equations are flagged as `REVIEW` ("Formule à vérifier")**, blocking one-click validation.

### Root Cause 6 — Subprocess Cold-Start Per Page & Image Degradation
- **What is running:**
  - `cv-scan.ts` spawns a brand-new Python interpreter process (`execFile(config.python, ['cv_scan.py', ...])`) for **every single page**, reloading ONNX Runtime, OpenCV, `RapidOCR`, and `RapidLaTeXOCR` weights from disk on every page.
  - `cv_scan.py` line 169 blends every page with `ImageOps.autocontrast(page, cutoff=.3)` at `0.35` alpha before recognition, and `math_crop` (line 60) resizes crops with `thumbnail((1000, 480))` and re-encodes them to PNG in memory before passing bytes to `RapidLaTeXOCR`.
  - When a PDF is uploaded to the `cv` recognizer (`cv-scan.ts` lines 38–42), it first spawns a Docker container to rasterize the PDF via `PDF.js` into base64 JPEG previews (quality 87), and then pipes those lossy JPEG previews into `cv_scan.py` one by one—ignoring any embedded PDF text layer or high-resolution crops.

### Root Cause 7 — Drift Between Documentation, Deleted Scripts, and Active Code
- `docs/digitization/RECOGNITION_QUALITY.md` and `EVALUATION_REPORT.md` describe an ensemble of `Pix2Text MFD 1.5`, `Pix2Text MFR 1.5`, `OnnxTR FormulaNet`, `PP-FormulaNet_plus-S`, and `Smaail0 HTR joint` implemented in `cv_models.py` and `cv_formula_paddle.py` (which are still imported by `.nexora-vision/ink-robustness/compare.py`).
- However, `cv_models.py` and `cv_formula_paddle.py` were removed from `backend/document-processor/`, and `cv_scan.py` + `cv-scan.ts` were reverted to the broken `RapidOCR` + `RapidLaTeXOCR` implementation (`cv-light-models`), leaving the documentation and actual codebase out of sync.

---

## 4. What Is Working vs. What Is Broken (Preservation Matrix)

| Subsystem | Location | Status | Action Required |
| --- | --- | --- | --- |
| **LaTeX Document Reconstruction (`exports.mjs`)** | `backend/document-processor/exports.mjs` | **Working Well** | **PRESERVE** (multi-column, inline math, figures, tables, TOC, TeX escaping) |
| **Isolated XeLaTeX PDF Compiler & ZIP/HTML Exporter** | `backend/document-processor/Dockerfile`, `cli.mjs`, `processor.ts` | **Working Well** | **PRESERVE** (hardened Docker sandbox, `-no-shell-escape`, `openin_any=p`) |
| **LaTeX Equation Validator & Syntax Repair** | `backend/document-processor/equation.mjs`, `clean-math.mjs` | **Working Well** | **PRESERVE & EXTEND** (expand macro allowlist if new math environments are needed) |
| **Digital Document Workspace Backend & DB Schema** | `backend/services/exam-submission-service/src/workspace/` | **Working Well** | **PRESERVE** (Prisma models, folders, versioning, leases, quotas, ownership checks) |
| **Frontend Review UI, Side-by-Side Reader & KaTeX Preview** | `frontend/components/PochetteScan.tsx`, `digital-workspace/` | **Working Well** | **PRESERVE** (side-by-side comparison, line follower, region editor) |
| **Evaluation Harness & Manifest Validator** | `backend/document-processor/corpus.py`, `evaluate_regions.py` | **Working Foundation** | **PRESERVE & EXPAND** (expand from 3 synthetic pages to 150–200 real/rendered samples) |
| **Page Boundary Rectification & Deskew** | `backend/document-processor/cv_preprocess.py` | **Partially Working** | **REFACTOR** into modular `pipeline/preprocessing/` with illumination normalization |
| **Layout & Formula Segmentation (`formula_line_windows`)** | `backend/document-processor/cv_preprocess.py`, `cv_scan.py` | **Broken** | **REPLACE** with learned layout/formula detection + connected-2D math grouping |
| **Mathematical Formula Recognizer (`RapidLaTeXOCR`)** | `backend/document-processor/cv_scan.py` | **Broken (0% accuracy)** | **REPLACE** with pretrained handwritten-capable MFR (e.g., Pix2Text MFR 1.5 / TexTeller 3.0 / FormulaNet) |
| **Handwritten Text Recognizer (`latin_PP-OCRv3_rec_mobile`)** | `backend/document-processor/cv_scan.py` | **Broken (100% CER)** | **REPLACE** with true HTR model (French-capable TrOCR / CRNN-CTC HTR) + line detector |
| **Model Loading & Configuration (`cv-scan.ts`, `cv_scan.py`)** | `backend/services/.../cv-scan.ts`, `cv_scan.py` | **Brittle / Hardcoded** | **REPLACE** with modular `ModelRegistry`, configurable providers, and persistent worker caching |

---

## 5. Technical Debt & Dependency Analysis

### 5.1 Python Dependencies (`backend/document-processor/`)
1. `requirements-cv.txt`:
   - `onnxruntime==1.23.2` (CPU only; clean and lightweight).
   - `rapidocr-onnxruntime==1.4.4` (printed OCR wrapper).
   - `rapid-latex-ocr==0.0.9` (**Technical Debt**: wraps `pix2tex` printed-only LaTeX-OCR with hardcoded `image_resizer.onnx` loop; unsuited for handwriting).
   - `numpy==1.26.4`, `opencv-python==4.11.0.86`, `tokenizers==0.22.2`, `pillow>=10.1,<14`, `requests>=2.32,<3`.
2. `requirements-training.txt`:
   - `torch==2.9.1`, `transformers==4.57.3`, `accelerate==1.12.0`, `peft==0.18.0` (used only by offline `fine_tune.py`).

### 5.2 Node.js Dependencies (`backend/` & `frontend/`)
- `exam-submission-service`: `express@^5.1.0`, `@prisma/client@^6.19.0`, `katex@0.19.0`, `zod@^4.1.0`.
- `document-processor/Dockerfile`: `node:24-bookworm-slim`, `texlive-xetex`, `fonts-lmodern`, `pdfjs-dist@6.5.438`, `@napi-rs/canvas@1.1.1`, `katex@0.19.0`.

### 5.3 Architectural & Code Technical Debt
1. **Hardcoded weight file list in TypeScript (`cv-scan.ts` line 20):**
   ```ts
   ['latin_PP-OCRv3_rec_mobile.onnx', 'encoder.onnx', 'decoder.onnx', 'image_resizer.onnx', 'tokenizer.json']
     .every(file => existsSync(join(models, file)))
   ```
   This prevents switching models without editing TypeScript service code.
2. **Global single-concurrency lock on photo preview (`routes.ts` line 64):**
   `let previewRunning = false` blocks all concurrent users with HTTP 429 (`Une photo est déjà en cours de transcription`) if any student is previewing a photo.
3. **Monolithic script coupling (`cv_scan.py`):**
   Preprocessing, layout segmentation, OCR, formula recognition, confidence scoring, and JSON serialization are tightly coupled in a 183-line procedural script with magic thresholds (`.40`, `.82`, `.79`, `.65`, `.075`, `.11`).
4. **76 orphaned `pip-*` temporary directories in workspace root:**
   Failed or interrupted `pip` invocations left 76 `pip-metadata-*`, `pip-unpack-*`, `pip-install-*`, `pip-ephem-wheel-cache-*`, and `pip-build-tracker-*` directories directly in the root folder.

---

## 6. Model Inventory & Storage Consumption Audit

### 6.1 Total Workspace Storage Breakdown

| Directory | Size (MiB) | Purpose & Audit Finding |
| --- | ---: | --- |
| `.nexora-vision/` | **6,381.05 MiB** | Local vision environments, caches, old Ollama blobs, and model weights (details below) |
| `frontend/` | **2,446.16 MiB** | Next.js app, `node_modules`, `.next` build cache, and static `public/annales/` PDFs |
| `archive/` | **1,126.70 MiB** | Legacy design archives and old prototype outputs |
| `tmp/` | **1,108.37 MiB** | Temporary build copies (`nexora-build-*`), CoMER checkpoints, and browser profiles |
| `backend/` | **861.87 MiB** | Express services, `node_modules`, Prisma clients, and `.test-tools` |
| `.git/` | **694.25 MiB** | Git object database |
| `microservices/` | **328.59 MiB** | Standalone NestJS foundation (not in active request path) |
| `docs/` | **32.30 MiB** | Project documentation and `cdc.pdf` |
| `pip-*` (76 root dirs) | **~30.00 MiB** | Orphaned pip unpack/metadata temporary directories in repo root |
| **Total** | **~13,009.29 MiB (~12.70 GiB)** | **Over 8.6 GiB is non-essential experimental clutter** |

### 6.2 `.nexora-vision/` Internal Breakdown & Model Inventory

| Subdirectory | Size (MiB) | Contents | Status |
| --- | ---: | --- | --- |
| `ollama-sheet/` | 1,436.07 MiB | Legacy Ollama binary/runtime distribution | **Obsolete (LLM era)** |
| `models/` | 906.63 MiB | Legacy Ollama GGUF/vision model blobs (`sha256-573c88...`) | **Obsolete (LLM era)** |
| `paddle-formula/` | 862.72 MiB | Paddle `PP-FormulaNet_plus-M` / `plus-S` weights and holdout crops | Experimental |
| `cv-run/` | 778.47 MiB | Duplicate Python virtual environment (Paddle/ONNX) | Redundant venv |
| `cv-models/` | 729.95 MiB | Multi-model weight directory (see table 6.3) | Candidate weights on disk |
| `cv-light/` | 390.95 MiB | Active Python 3.12 virtual environment (`DOCUMENT_CV_PYTHON`) | **Active venv** |
| `cv-wheelhouse/` | 311.72 MiB | Cached `.whl` files | Redundant cache |
| `uv-cache/` | 302.84 MiB | `uv` package manager cache | Redundant cache |
| `cv/` | 296.64 MiB | Another duplicate Python virtual environment | Redundant venv |
| `cv-light-models/` | 179.22 MiB | Active model directory (`DOCUMENT_CV_MODELS_DIR`) | **Active (broken accuracy)** |
| `cv-dml/` | 71.04 MiB | DirectML ONNX Runtime test environment | Experimental |
| Other (`hub-libs`, `regional-benchmark`, `pip-cache`, `cv-native`, `ocr`, `cv-paddle`, `recognition-test`) | 114.80 MiB | Test crops (`recognition-test` 1.47 MiB) and small scratch dirs | Keep `recognition-test` |

### 6.3 Inventory of Pretrained Model Weights Already Present on Disk

| Model Name | Location on Disk | Weight Size | Architecture | Task | Current Status |
| --- | --- | ---: | --- | --- | --- |
| **PP-OCRv3 Latin Mobile Rec** | `cv-light-models/latin_PP-OCRv3_rec_mobile.onnx` | 8.56 MiB | MobileNetV3 + CTC | Printed Latin text line recognition | **Active in `cv_scan.py`** (fails on handwriting) |
| **PP-OCRv4 Det Mobile** | `cv-models/ch_PP-OCRv4_det_mobile.onnx` | 4.53 MiB | DBNet (MobileNetV3) | Text box detection | On disk (`cv-models/`) |
| **PP-OCRv5 Latin Mobile Rec** | `cv-models/latin_PP-OCRv5_rec_mobile.onnx` | 7.54 MiB | SVTR-LCNet + CTC | Printed/scene Latin text recognition | On disk (`cv-models/`) |
| **RapidLaTeXOCR (`pix2tex`)** | `cv-light-models/{encoder,decoder,image_resizer}.onnx` | 170.63 MiB | ViT/ResNet + Transformer + Resizer | Printed formula to LaTeX | **Active in `cv_scan.py`** (0/8 on handwriting) |
| **Pix2Text MFD 1.5** | `cv-models/formula-detector.onnx` | 76.59 MiB | YOLOv8 / DocLayout-based MFD | 2D inline & isolated formula detection | On disk (`cv-models/`); **not used by `cv_scan.py`** |
| **Pix2Text MFR 1.5** | `cv-models/mfr-1.5/{encoder_model,decoder_model}.onnx` | 114.11 MiB | DeiT Encoder + TrOCR Decoder (ONNX) | Handwritten & printed formula to LaTeX | On disk (`cv-models/`); **5/8 exact on CROHME** |
| **OnnxTR FormulaNet** | `cv-models/formulanet-onnx/model.onnx` | 102.40 MiB | HGNetV2 Encoder + Transformer Decoder | Handwritten & printed formula to LaTeX | On disk (`cv-models/`); **6/8 exact on CROHME** |
| **PP-FormulaNet_plus-S** | `cv-models/plus-s/inference.pdiparams` | 249.20 MiB | Paddle FormulaNet+ Small | Handwritten & printed formula to LaTeX | On disk (`cv-models/`); requires Paddle runtime |
| **Smaail0 HTR Joint** | `cv-models/htr-joint.onnx` | 4.93 MiB | CRNN + CTC (IAM + RIMES + KHATT) | Handwritten French/English text line HTR | On disk (`cv-models/`); non-commercial weights |

---

## 7. Preliminary Assessment of Pretrained Model Candidates (Input to Phase 2)

1. **Mathematical Expression Recognition (MER)**:
   - **TexTeller 3.0**: Modern ViT/Swin encoder-decoder trained on 80M+ printed and handwritten formulas (including MathWriting & CROHME). Strong candidate to evaluate alongside ONNX-exported models for accuracy vs. size/CPU latency trade-off.
   - **Pix2Text MFR 1.5 (ONNX, 114 MiB)**: Already on disk in `.nexora-vision/cv-models/mfr-1.5/`. Runs on `onnxruntime` CPU in ~1.5–2.0s per formula without PyTorch or Paddle dependencies;MIT-licensed code.
   - **OnnxTR FormulaNet (ONNX, 102 MiB)**: Already on disk in `.nexora-vision/cv-models/formulanet-onnx/`. Single unified ONNX graph (`HGNetV2`), fast CPU inference, strong complement or primary alternative.
   - **TrOCR-LaTeX / UniMERNet**: Will be benchmarked in Phase 2 for weight footprint, CPU latency, and accuracy on complex 2D structures.
2. **Handwritten Text Recognition (HTR)**:
   - **Microsoft TrOCR (`trocr-base-handwritten` / French fine-tuned TrOCR checkpoints such as `dj0w/trocr-french-handwriting-v5` or ONNX-exported TrOCR)**: VisionEncoderDecoder (DeiT/BEiT + RoBERTa) capable of high-accuracy cursive transcription, exportable to ONNX for CPU inference.
   - **Lightweight CRNN-CTC / SVTR HTR models**: Ultra-fast CPU execution (< 50 ms/line), though sensitive to language vocabulary and license terms (e.g., `Smaail0/handwriting-reader` is 4.93 MiB ONNX but carries a non-commercial restriction on weights).
3. **Document Layout & Formula Detection**:
   - **Pix2Text MFD 1.5 (`formula-detector.onnx`, 76.6 MiB) / DocLayout-YOLO**: Learned 2D object detector that directly predicts `inline` and `isolated` mathematical formula bounding boxes without slicing 2D fractions/limits/integrals into horizontal strips, paired with PP-OCRv4 text detection (`ch_PP-OCRv4_det_mobile.onnx`, 4.53 MiB) and OpenCV table/figure region extraction.

---

## 8. Recommended Improvements & Next Implementation Steps

1. **Phase 2 — Deep Model Research & Selection (`docs/MODEL_SELECTION.md`)**:
   - Benchmark and compare `TexTeller 3.0`, `Pix2Text MFR 1.5`, `OnnxTR FormulaNet`, `PP-FormulaNet_plus-S`, and `TrOCR-LaTeX` for math recognition; `Microsoft TrOCR` (and French HTR variants) for handwriting; and `DocLayout-YOLO` / `Pix2Text MFD 1.5` for layout/formula detection across all 11 required criteria (Accuracy, Model size, Architecture, Input, Output, CPU, GPU, RAM, VRAM, License, Maintenance).
2. **Phase 3 — Target Modular Architecture Design (`docs/ARCHITECTURE.md`)**:
   - Replace the monolithic `cv_scan.py` script with a clean, typed modular Python package (`backend/pipeline/{preprocessing,layout,segmentation,recognition,reconstruction,validation}` + `backend/models/{model_registry.py,model_config.py}`) that integrates seamlessly with the existing Express/Prisma workspace and XeLaTeX Docker compiler.
   - Introduce persistent worker model caching (or batch page processing) so models are not cold-loaded from disk on every single page.
   - Fix confidence calibration so valid high-confidence formulas are not hardcoded to `0.79`.
3. **Phase 4 & 5 — Reproducible 150–200 Sample Benchmark & Dataset Strategy (`evaluation/benchmark_report.md`, `docs/DATASET_STRATEGY.md`)**:
   - Build a 150–200 sample evaluation benchmark covering handwritten French text lines, 2D mathematical formulas (fractions, matrices, integrals, derivatives, limits, subscripts/superscripts), and mixed handwritten pages, with zero writer/document leakage.
4. **Phase 6 & 7 — Incremental Implementation, Optimization, Testing & Cleanup**:
   - Implement the modular recognition pipeline, run full regression benchmarks, optimize CPU/ONNX inference, and clean up the >8.6 GiB of obsolete Ollama blobs and temporary directories once approved.
