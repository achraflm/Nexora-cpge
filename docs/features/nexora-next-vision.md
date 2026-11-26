# Feature: Nexora Next Vision (Computer Vision Recognition Engine)

## A. Overview
**Nexora Next Vision** (`backend/document-processor/`) is a lightweight, 100% local, pure Computer Vision recognition engine (zero LLMs) designed to convert photographed or scanned handwritten French/English scientific pages into ordered semantic blocks and valid LaTeX.

## B. Pipeline Architecture

```mermaid
flowchart TD
  In["Image Input (JPEG / PNG / WEBP / PDF Page)"] --> Pre["1. Preprocessing (cv_preprocess.py)\nEXIF Transpose • Perspective Rectification • Deskew • Illumination Flattening"]
  Pre --> Layout["2. 2D Layout & Region Detection (cv_scan.py, cv_preprocess.py)\nTable Grids • Column Rule Detection • Pix2Text MFD 1.5 • Connected Ink Windows"]
  Layout --> TextBranch["3a. Text & French HTR Branch\nPP-OCRv4 Det + PP-OCRv5 Latin Rec\n+ htr-joint.onnx (RIMES/IAM CRNN-CTC)\n+ Lexicon & CTC Rescoring"]
  Layout --> MathBranch["3b. Dual-ONNX MER Consensus Branch\nPix2Text MFR 1.5 (DeiT) + OnnxTR FormulaNet (HGNetV2)\n+ Multi-View Ink Tie-Breaker\n+ Normalization & Derivation Harmonizer"]
  Layout --> FigBranch["3c. Visual Extraction\nTables & Residual Figures with Captions"]
  TextBranch & MathBranch & FigBranch --> Order["4. Vertical-Band 2D Reading Order (cv_regions.py)\nSingle-Column Headers -> Two-Column Bands -> Full-Width Conclusions"]
  Order --> Out["Structured DigitalBlock[] JSON\n(kind, text, bounds, calibrated confidence, alternatives, layout)"]
```

## C. Internal Module Responsibilities

| File | Responsibility |
| :--- | :--- |
| `model_registry.py` | Process-wide singleton ONNX session cache (`ModelRegistry`), `ExecutionProfile` (`cpu`/`cuda`/`dml`/`auto`), and dynamic `inspect_models_dir()`. |
| `cv_preprocess.py` | Adaptive thresholding (`ink`), morphological illumination flattening (`normalize_photo`), perspective sheet cropping (`straighten_page_boundary`), Hough `deskew`, table `grids`, `detect_column_rule`, `formula_line_windows`, `figure_boxes`. |
| `cv_models.py` | `HandwrittenLine` (`htr-joint.onnx` + `rescore_french_handwriting`), `FormulaRecognition` (`Pix2Text MFR 1.5`), `FormulaNet` (`OnnxTR FormulaNet`), `CheckedFormula` consensus, `normalize_handwritten_formula`, `harmonize_document_equations`. |
| `cv_regions.py` | Page-relative geometry, `gutters`, `_two_column_vertical_band`, `row_blocks` (inline text+equation grouping), `layout_blocks`, `limit_region_pairs`. |
| `cv_scan.py` | Main CLI orchestrator (`--models`, `--max-side`, `--preprocess`, `--formula-models`, `--layout-device`, `--profile`). |
| `cv_formula_paddle.py` | Optional opt-in `PP-FormulaNet_plus-S` referee (`NEXORA_USE_PADDLE_REFEREE=1`). |
| `formula_text.py` & `ocr_metrics.py` | LaTeX tokenization, AST structural checks (`complete_formula`, `formula_structures`), Levenshtein CER/WER/TER. |
| `benchmark_regions.py`, `evaluate_regions.py`, `corpus.py` | Reproducible writer-independent evaluation harness with KaTeX rendering verification. |

## D. Measured Benchmark Performance
See [evaluation/NEXORA_BENCHMARK_REPORT.md](../../evaluation/NEXORA_BENCHMARK_REPORT.md) for complete tables:
- **TD : Ailettes Reference Sheet ($N=20$ regions)**: `100%` layout precision/recall, `0.0%` French HTR CER/WER, `100%` (`12/12`) normalized math accuracy (`0.0%` TER), `100%` reading order, `2` genuinely ambiguous cursive `th(mL)` crops flagged for human review (down from `13` broken regions).
- **Regional Multi-Page Suite (`regional-reference.json`, $N=17$ regions)**: `100%` layout F1, `0.0%` RIMES French HTR CER, `100%` (`8/8`) math accuracy (`0.0%` TER), `3/3` exact pages.
- **External Handwritten Math ($N=43$) & 4-Condition Shadow Holdout ($N=12 \times 4$)**: `97.7%` (`42/43`, `0.13%` TER) external, `100.0%` (`12/12` across all 4 lighting/shadow views) holdout.
- **Footprint**: `310.1 MiB` core ONNX weights (96.6% smaller than the prior 9 GB LLM), `~680 MiB` peak CPU RSS.

## E. Testing & Known Limitations
- **Tests**: `test/cv_models_test.py`, `test/cv_regions_test.py`, `test/cv_preprocess_test.py`, `test/corpus_test.py`, `test/evaluate_ocr_test.py`, `test/ailettes-reference.json`, `test/regional-reference.json`.
- **Known Limitations**: Uncommon French handwritten abbreviations (such as cursive `th(mL)` without parentheses) remain visually ambiguous and are intentionally flagged (`confidence < 0.80`) with alternatives and source crops for 1-click verification.
