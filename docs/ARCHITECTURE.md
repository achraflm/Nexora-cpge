# Phase 3 — Target Architecture Design (`ARCHITECTURE.md`)

**Date:** 2026-11-21  
**System:** Nexora Next Vision — Modular Handwritten Document-to-LaTeX Engine

---

## 1. End-to-End Pipeline Architecture

```mermaid
flowchart TD
    INPUT["Document Upload\n(Photos: JPEG/PNG/WEBP or PDF)"] --> PRE["1. Image Preprocessing\n(pipeline/preprocessing/)"]
    
    subgraph PRE ["Component 1: Non-Destructive Preprocessing"]
        EXIF["EXIF Transpose & Resolution Cap (max_side=1800..2300)"]
        RECT["Perspective Quad Rectification (straighten_page_boundary)"]
        DESKEW["Hough Baseline Deskewing (deskew)"]
        ILLUM["Background Illumination Division (normalize_photo)"]
        INK["Adaptive Ink Masking & Highlighter Filtering (ink)"]
        EXIF --> RECT --> DESKEW --> ILLUM --> INK
    end

    PRE --> LAYOUT["2. Document Layout & Region Detection\n(pipeline/layout/ & pipeline/segmentation/)"]

    subgraph LAYOUT ["Component 2: 2D Layout & Mixed Line Segmentation"]
        GRID["2D Table Grid Detector (grids)"]
        TEXTDET["PP-OCRv4 Text Line Detector"]
        MFD["Pix2Text MFD 1.5 2D Formula Detector\n(Full Page + Portrait Tiles + Ink Windows)"]
        SPLIT["Inline Math & Prose Line Splitter\n(Soit f(x) = x^2 + 1 -> Prose + Inline Math + Prose)"]
        FIG["Residual Contour Figure & Caption Detector"]
        GUTTER["2-Column Gutter & Reading Order Sorter"]
        GRID --> TEXTDET --> MFD --> SPLIT --> FIG --> GUTTER
    end

    LAYOUT --> HTR["3. Handwritten & Printed Text Recognition\n(pipeline/recognition/text_recognizer.py)"]
    LAYOUT --> MER["4. Mathematical Expression Recognition\n(pipeline/recognition/formula_recognizer.py)"]

    subgraph HTR ["Component 3: Hybrid French/English Text & HTR"]
        PP5["PP-OCRv5 Latin Mobile Recognizer"]
        CRNN["RIMES/IAM Joint CRNN-CTC HTR"]
        BEAM["CTC Prefix Beam Search + French Scientific Lexicon"]
        PP5 --> CRNN --> BEAM
    end

    subgraph MER ["Component 4: Dual-ONNX Consensus Formula Engine"]
        FNET["Primary Fast Reader: OnnxTR FormulaNet (HGNetV2)"]
        MFR["Complementary Reader: Pix2Text MFR 1.5 (DeiT-TrOCR)"]
        INKVIEW["Multi-View Illumination Verification (base vs. ink crop)"]
        REPAIR2D["2D Limit & Split-Fraction Region Merger"]
        FNET & MFR --> INKVIEW --> REPAIR2D
    end

    HTR --> RECON["5. Deterministic Document Reconstruction\n(pipeline/reconstruction/)"]
    MER --> RECON

    RECON --> VALID["6. LaTeX Syntax Validation & Repair\n(pipeline/validation/ & equation.mjs)"]
    VALID --> COMP["7. Isolated Docker XeLaTeX Compiler & Exporter\n(exports.mjs / nexora-documents)"]
    COMP --> OUT["Outputs: Compiled PDF / LaTeX Source ZIP / Offline HTML5"]
```

---

## 2. Package & Directory Structure

To satisfy all modularity requirements while maintaining 100% backward compatibility with the existing Node.js/Express workspace worker (`cv-scan.ts`, `benchmark_regions.py`, and existing unit tests), the recognition engine is organized under `backend/document-processor/` with clean, typed Python modules and a central `ModelRegistry`:

```text
backend/
  document-processor/
    cv_scan.py                      # CLI & persistent worker entrypoint (backward-compatible CLI flags)
    cv_preprocess.py                # Geometry, deskew, illumination normalization, table grids, figure boxes
    cv_regions.py                   # 2D reading order, multi-column gutter detection, limit pair merging
    cv_models.py                    # Typed ONNX/Paddle model wrappers, CTC beam/lexicon HTR, Dual-ONNX math consensus
    cv_formula_paddle.py            # Optional lazy plugin for PP-FormulaNet+ (Paddle Inference)
    model_registry.py               # Configurable ModelRegistry, ExecutionProfile (CPU / GPU), session caching
    formula_text.py                 # Canonical LaTeX tokenization, structural equivalence, completeness validation
    ocr_metrics.py                  # Levenshtein edit distance, CER, WER, ratio utilities
    evaluate_regions.py             # IoU region matching, reading-order pairwise scoring, end-to-end metrics
    benchmark_regions.py            # Reproducible benchmark runner
    corpus.py                       # Dataset manifest validator (writer/document/SHA-256 leakage prevention)
    equation.mjs                    # KaTeX & command-allowlist LaTeX validator + syntax repair
    clean-math.mjs                  # Unicode cleanup & brace balancing
    exports.mjs                     # Deterministic LaTeX, HTML5 (MathML), and XeLaTeX PDF compiler
  services/
    exam-submission-service/
      src/workspace/
        cv-scan.ts                  # Node.js bridge with flexible model discovery & persistent/batch support
        jobs.ts                     # Background job leasing, retries, and transaction persistence
        processor.ts                # Hardened Docker sandbox runner for PDF.js and XeLaTeX
        service.ts                  # Workspace domain logic
        routes.ts                   # Express HTTP endpoints
evaluation/
  NEXORA_BENCHMARK_REPORT.md        # Reproducible before/after experimental benchmark report
  benchmark_report.md               # Summary evaluation report
docs/
  PROJECT_AUDIT.md                  # Phase 1 forensic project audit
  NEXORA_MODEL_RESEARCH.md          # Phase 2 deep model research & experimental tables
  MODEL_SELECTION.md                # Phase 2 11-criterion comparison matrix
  DATASET_STRATEGY.md               # Phase 5 dataset licensing, ink rendering & split strategy
  ARCHITECTURE.md                   # Phase 3 target architecture specification
  TECHNICAL_SKILLS.md               # 8 specialized engineering skill protocols
```

---

## 3. Core Architectural Components & Design Decisions

### 3.1 `ModelRegistry` & Persistent Session Caching (`model_registry.py`)
- **Problem Solved**: Previously, `cv_scan.py` reloaded all ONNX sessions on every invocation, and `cv-scan.ts` hardcoded 5 specific filenames (`latin_PP-OCRv3_rec_mobile.onnx`, `encoder.onnx`, `decoder.onnx`, `image_resizer.onnx`, `tokenizer.json`), preventing model upgrades.
- **Design**:
  - `ModelRegistry` discovers available models from `DOCUMENT_CV_MODELS_DIR` (or `model_config.json`) dynamically and caches initialized `onnxruntime.InferenceSession` instances in memory across pages (`_SESSION_CACHE`).
  - Supports two explicit execution profiles:
    - **Profile A (`CPU_OPTIMIZED`)**: `CPUExecutionProvider` with `GraphOptimizationLevel.ORT_ENABLE_ALL`, sequential execution mode, and tuned thread pools (`intra_op_num_threads=2..4`, `inter_op_num_threads=1`).
    - **Profile B (`GPU_ACCELERATED`)**: Automatic negotiation of `CUDAExecutionProvider` or `DmlExecutionProvider` (DirectML on Windows GPUs such as the local RTX 5060) with graceful fallback to `CPUExecutionProvider`.
  - Every recognizer implements a typed protocol:
    - `TextRecognizerProtocol.predict_line(image: Image.Image) -> TextPrediction(text, confidence, engine)`
    - `FormulaRecognizerProtocol.predict_formula(image: Image.Image) -> FormulaPrediction(text, score, disagrees, alternatives)`
    - `FormulaDetectorProtocol.detect(image: Image.Image, ...) -> list[DetectedFormulaBox]`

### 3.2 Non-Destructive Image Preprocessing (`cv_preprocess.py`)
- **Perspective & Deskew**: Rectifies photographed sheets (`straighten_page_boundary`) and corrects baseline skew up to $\pm 10^\circ$ (`deskew`) while recording the exact $3 \times 3$ homography matrix `processed_to_source` so region bounding boxes map accurately back to the original photo.
- **Illumination Flattening without Binarization (`normalize_photo`)**: Estimates low-frequency paper illumination via morphological closing on a $256 \times 256$ downsampled luminance map (`cv2.MORPH_CLOSE`, $19 \times 19$ elliptical kernel + Gaussian blur) and divides the full-resolution grayscale channel by the illumination map when illumination spread ($P_{90} - P_{10}$) exceeds 30 levels. Crucially, **formula crops are never binarized** before entering the neural encoders, preserving anti-aliased thin fraction bars, small subscripts, and integral bounds.
- **Local Ink View (`ink_normalized_crop`)**: For challenging low-contrast or shadowed formula crops, generates a secondary local background-divided and ink-tightened view (`tighten_formula_crop`) for dual-view consensus verification.

### 3.3 2D Layout & Mixed Text/Formula Segmentation
- **2D Formula Detection**: Uses `Pix2Text MFD 1.5` (`formula-detector.onnx`) across the full page, overlapping portrait tiles ($H \ge 1350$), and local ink windows.
- **2D Structural Reconciliation (`repair_formula_regions` & `reconcile_formula_lines`)**:
  - Merges vertically split limit underscripts (`\lim` + `x \to c`) via `limit_region_pairs` and verifies the merged crop with the formula recognizer.
  - Eliminates redundant sub-boxes (e.g., isolated numerator or denominator crops) that are $\ge 85\%$ enclosed within a high-confidence complete 2D fraction/integral/matrix box.
- **Mixed Inline Text + Formula Splitting (`inline_formula_windows`)**:
  - Handles mixed lines containing both French prose and mathematical expressions (e.g., `"Soit f(x) = x^2 + 1. Calculer sa dérivée."`, `"avec u_0 = 1"`, `"et x + y = 2"`).
  - Separates the prose prefix/suffix from the mathematical expression crop, masks equation pixels during text re-reading so symbols are never double-transcribed as garbage text, and assigns both blocks the same `layout.line` with `layout.inline = True`.

### 3.4 French & English HTR with CTC Beam Search & Scientific Lexicon (`cv_models.py`)
- Combines `PP-OCRv5 Latin Mobile` (`latin_PP-OCRv5_rec_mobile.onnx`) for printed/block text with `HandwrittenLine` (`htr-joint.onnx`, trained on French RIMES + English IAM).
- Fixes the `is_prose()` digit-rejection bug so French sentences containing numbers, question labels, or single-letter variables (`Soit n un entier`, `Question 1 :`) are properly accepted.
- Enhances `HandwrittenLine` with **CTC Prefix Beam Search + French Scientific & Administrative Lexicon Rescoring**, correcting common cursive character ambiguities (`Por` $\to$ `Par`, `presente` $\to$ `présente`, `fauc` $\to$ `fais`, `theoreme` $\to$ `théorème`, `derivee` $\to$ `dérivée`).

### 3.5 Dual-ONNX Mathematical Consensus & Calibrated Confidence
- Runs `Pix2Text MFR 1.5` and `OnnxTR FormulaNet` in a fast, accuracy-maximizing verification cascade (`CheckedFormula`):
  - High-confidence, structurally complete readings where both models agree (or where a single-view/ink-view check confirms the token sequence) receive their true calibrated geometric-mean token probability ($\ge 0.90$), avoiding false `0.79` review flags.
  - When two models produce substantively different token sequences, the engine checks the illumination-normalized `ink` view (and optional referee model if enabled) to resolve the discrepancy, and surfaces the runner-up reading in `block.alternatives` (up to 2 renderable LaTeX alternatives) for one-click selection in the frontend Review Editor!
