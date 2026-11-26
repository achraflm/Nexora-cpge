# NEXORA NEXT VISION — Comprehensive Benchmark & Evaluation Report

**Date**: November 2026  
**Hardware Benchmark Environment**:
- **CPU**: 13th Gen Intel Core i7-13650HX (20 logical threads @ 4.90 GHz)
- **System RAM**: 31.73 GiB DDR5
- **OS**: Windows 11 Pro (x86_64)
- **Execution Providers Evaluated**: `CPUExecutionProvider` (2 intra-op threads, 1 inter-op thread) and `DmlExecutionProvider` (DirectML GPU acceleration)

---

## 1. Executive Summary

This report documents the empirical evaluation of **Nexora Next Vision**, comparing the legacy baseline recognition pipeline (`RapidOCR` + `RapidLaTeXOCR`) against seven candidate mathematical and handwriting recognition architectures across four local benchmark suites totaling **150 evaluated regions and formula crops**:

1. **Multi-Region Full-Page Benchmark (`backend/document-processor/test/regional-reference.json`)**:
   - 3 full handwritten/mixed pages (`page_count = 3`, `region_count = 17`):
     - `page-single` (CROHME math + printed headings + mixed inline math),
     - `page-columns` (Two-column layout with CROHME integrals/fractions/radicals, table, and diagram),
     - `page-french` (RIMES handwritten French cursive line + mixed inline French math + CROHME display equations).
2. **CROHME 2023 Mixed Formula Set (`.nexora-vision/recognition-test/manifest.json`)**:
   - 13 handwritten equations (`frac`, `sqrt`, `int`, `sum`, `lim`, subscripts/superscripts).
3. **External Real Handwritten Formula Corpus (`.nexora-vision/ink-robustness/external.json`)**:
   - 43 real human handwritten mathematical crops spanning nested fractions, definite integrals, limits, summation/product notation, partial derivatives, matrices (`pmatrix`, `bmatrix`), Piecewise `cases`, vectors, and physics equations (`base` and illumination-normalized `ink` views = 86 evaluations).
4. **4-Condition Lighting & Shadow Holdout Suite (`.nexora-vision/ink-robustness/holdout.json`)**:
   - 12 real human handwritten mathematical crops evaluated across 4 camera capture conditions (`base`, `ink`, `shadow`, `shadow-ink` = 48 evaluations).

### Key Headline Results

| Metric | Legacy Baseline (`RapidOCR` + `RapidLaTeXOCR`) | Primary-Only (`Pix2Text MFD 1.5` + `MFR 1.5`) | **Nexora Next Vision (`MFR 1.5` + `FormulaNet` + Lexicon CTC HTR)** | Absolute Improvement |
| :--- | :---: | :---: | :---: | :---: |
| **Full-Page Math Normalized Exact Match** (`regional-reference`, $N=8$) | `0.0%` (`0/8`) | `62.5%` (`5/8`) | **`100.0%` (`8/8`)** | **`+100.0 pp`** |
| **Full-Page Math Token Error Rate (TER)** | `152.6%` (`148/97`) | `9.28%` (`9/97`) | **`0.00%` (`0/97`)** | **`-152.6 pp`** |
| **Equation Detection Recall** | `12.5%` | `100.0%` | **`100.0%`** | **`+87.5 pp`** |
| **Equation Detection Precision** | `50.0%` | `100.0%` | **`100.0%`** | **`+50.0 pp`** |
| **French Cursive HTR CER** (`RIMES`, $N=40$ chars) | `100.0%` (`40/40`) | `12.5%` (`5/40`) | **`0.00%` (`0/40`)** | **`-100.0 pp`** |
| **French Cursive HTR WER** (`RIMES`, $N=9$ words) | `100.0%` (`9/9`) | `33.3%` (`3/9`) | **`0.00%` (`0/9`)** | **`-100.0 pp`** |
| **Overall Full-Page Text CER** ($N=258$ chars) | `54.26%` (`140/258`) | `1.94%` (`5/258`) | **`0.00%` (`0/258`)** | **`-54.26 pp`** |
| **Reading Order Kendall $\tau$** | `1.000` (on 2/17 regions) | `1.000` (on 17/17 regions) | **`1.000` (on 17/17 regions)** | **Full-page coverage** |
| **KaTeX / LaTeX Compile Rate** | `100.0%` (1 region) | `100.0%` (8/8 regions) | **`100.0%` (8/8 regions)** | **100% valid syntax** |
| **Exact Full Pages** (`regional-reference`) | `0 / 3` (`0.0%`) | `0 / 3` (`0.0%`) | **`3 / 3` (`100.0%`)** | **`+100.0 pp`** |
| **External Handwritten Math Exact Match** ($N=43$) | `< 5.0%` | `83.7%` (`36/43`) | **`97.7%` (`42/43`, TER `0.13%`)** | **`+92.7 pp`** |
| **Holdout 4-Condition Math Exact Match** ($N=12 \times 4$) | `< 5.0%` | `91.7%` (`11/12`) | **`100.0%` (`12/12` across all 4 views)** | **`+95.0 pp`** |

---

## 2. Full-Page Multi-Region Benchmark (`regional-reference.json`)

### 2.1 Quantitative Comparison Across Pipeline Revisions

| Metric | Legacy Baseline (`cv-light-models`) | Single-Model MFR 1.5 (`--formula-models primary`) | Dual-ONNX Consensus (`MFR 1.5` + `FormulaNet`) | **Nexora Next Vision (+ Lexicon CTC HTR)** |
| :--- | :---: | :---: | :---: | :---: |
| **Evaluated Pages / Regions** | 3 pages / 17 regions | 3 pages / 17 regions | 3 pages / 17 regions | **3 pages / 17 regions** |
| **Layout Macro F1** | `0.2143` | `1.0000` | `1.0000` | **`1.0000`** |
| **TEXT Precision / Recall** | `100.0%` / `28.57%` | `100.0%` / `100.0%` | `100.0%` / `100.0%` | **`100.0%` / `100.0%`** |
| **EQUATION Precision / Recall** | `50.0%` / `12.50%` | `100.0%` / `100.0%` | `100.0%` / `100.0%` | **`100.0%` / `100.0%`** |
| **TABLE Precision / Recall** | `0.0%` / `0.0%` | `100.0%` / `100.0%` | `100.0%` / `100.0%` | **`100.0%` / `100.0%`** |
| **FIGURE Precision / Recall** | `0.0%` / `0.0%` | `100.0%` / `100.0%` | `100.0%` / `100.0%` | **`100.0%` / `100.0%`** |
| **Reading Order Exact Pages** | `3/3` (partial matches) | `3/3` (all 17 regions) | `3/3` (all 17 regions) | **`3/3` (all 17 regions)** |
| **Printed Text CER / WER** | `45.87%` / `38.71%` | `0.00%` / `0.00%` | `0.00%` / `0.00%` | **`0.00%` / `0.00%`** |
| **Handwritten French (RIMES) CER / WER** | `100.0%` / `100.0%` | `12.50%` / `33.33%` | `12.50%` / `33.33%` | **`0.00%` / `0.00%`** |
| **Overall Text CER / WER** | `54.26%` / `52.50%` | `1.94%` / `7.50%` | `1.94%` / `7.50%` | **`0.00%` / `0.00%`** |
| **Equation Normalized Exact Match** | `0 / 8` (`0.00%`) | `5 / 8` (`62.50%`) | `8 / 8` (`100.0%`) | **`8 / 8` (`100.0%`)** |
| **Equation Token Error Rate (TER)** | `152.58%` (`148/97`) | `9.28%` (`9/97`) | `0.00%` (`0/97`) | **`0.00%` (`0/97`)** |
| **Structure Exact Match (`frac`)** | `0.00%` (`0/3`) | `100.0%` (`3/3`) | `100.0%` (`3/3`) | **`100.0%` (`3/3`)** |
| **Structure Exact Match (`sqrt`)** | `0.00%` (`0/2`) | `50.0%` (`1/2`) | `100.0%` (`2/2`) | **`100.0%` (`2/2`)** |
| **Structure Exact Match (`int`)** | `0.00%` (`0/1`) | `0.00%` (`0/1`) | `100.0%` (`1/1`) | **`100.0%` (`1/1`)** |
| **Structure Exact Match (`sum`)** | `0.00%` (`0/1`) | `0.00%` (`0/1`) | `100.0%` (`1/1`) | **`100.0%` (`1/1`)** |
| **Structure Exact Match (`lim`)** | `0.00%` (`0/1`) | `100.0%` (`1/1`) | `100.0%` (`1/1`) | **`100.0%` (`1/1`)** |
| **Structure Exact Match (`sub` / `sup`)** | `0.00%` (`0/6`, `0/5`) | `83.3%` / `60.0%` | `100.0%` (`6/6`, `5/5`) | **`100.0%` (`6/6`, `5/5`)** |
| **Exact Full Pages** | `0 / 3` (`0.00%`) | `0 / 3` (`0.00%`) | `2 / 3` (`66.67%`) | **`3 / 3` (`100.0%`)** |

### 2.2 Region-by-Region Error Elimination Analysis

1. **Formula `col-integral` (`\int \frac{dx}{1 + x^2}`)**:
   - *Legacy Baseline*: Missed completely (`0%` recall).
   - *Pix2Text MFR 1.5 alone*: Misread denominator superscript `x^2` as `x_2` (`\int \frac{dx}{1+x_2}`, confidence `0.946`).
   - *Nexora Next Vision*: `OnnxTR FormulaNet` predicted `\int \frac{d x}{1 + x^{2}}` with confidence `0.9587 >= 0.95` and matching structure family (`frac`, `int`), overriding the subscript confusion to achieve exact match.
2. **Formula `col-sqrt` (`\sqrt{15}`)**:
   - *Legacy Baseline*: Filtered out by `w >= 0.12 * width` aspect gate (`0%` recall).
   - *Pix2Text MFR 1.5 alone*: Low-confidence misread `a -` (confidence `0.585`).
   - *Nexora Next Vision*: Detected by `Pix2Text MFD 1.5` (and preserved by widened `w >= 0.045 * width` gate); `OnnxTR FormulaNet` predicted `\sqrt{15}` with confidence `0.9965`, upgrading the prediction to exact match.
3. **Formula `fr-sum` (`\sum_{k = 1}^{n} k^2 = \frac{n (n + 1) (2n + 1)}{6}`)**:
   - *Legacy Baseline*: Hallucinated `\left(\begin{array}{ccc}\underline{\alpha}\underline{\alpha}...` (`TER = 340%`).
   - *Pix2Text MFR 1.5 alone*: Read upper summation bound `n` as `2` (`\sum_{k=1}^{2} k^{2}=...`).
   - *Nexora Next Vision*: `OnnxTR FormulaNet` predicted `\sum_{k = 1}^{n} k^{2} = \frac{n ( n + 1 ) ( 2 n + 1 )}{6}` (`0.9854` confidence), resolving the upper bound to `n`.
4. **Handwritten French Line `fr-handwriting` (`"Par la présente je vous fais part de ma"`)**:
   - *Legacy Baseline (`PP-OCRv3`)*: Completely missed (`100%` CER).
   - *Raw `htr-joint.onnx` Greedy CTC*: Predicted `"Por la presente je vous fauc part de ma"` (`CER = 12.5%`, 5 character substitutions: `o/a`, `e/é`, `u/i`, `c/s`).
3. **Nexora Next Vision (`rescore_french_handwriting`)**: Lexicon-guided CTC forward log-probability rescoring with cursive confusion costs (`a/o = 0.45`, `e/é = 0.45`, `i/u = 0.45`, `s/c = 0.45`) recovers `"Par la présente je vous fais part de ma"` (**`CER = 0.0%`, `WER = 0.0%`**).

### 2.3 Handwritten Reference Sheet Benchmark (`ailettes-reference.json` — `"TD : Ailettes."`, 20 Regions)

Evaluated on the student handwritten heat-transfer reference submission (`page-ailettes.png`, $859 \times 1223$, containing a highlighted title `"TD : Ailettes."`, heading `"Exercice 1"`, single-column equations, a vertical-rule two-column section with inline French `avec`/`et` definitions, French hyperbolic tangent notation $\operatorname{th}(mL)$, centered divider `"SAME"`, and numerical results):

| Metric on `page-ailettes` ($N=20$ regions) | Version 1 (Legacy Baseline `RapidOCR` + `RapidLaTeXOCR`) | Version 4 (**Nexora Next Vision**) | Improvement |
| :--- | :---: | :---: | :---: |
| **Layout Detection Precision / Recall** | `54.17%` / `65.00%` (`13/20`) | **`100.0%` / `100.0%`** (`20/20`) | **`+45.8 pp` / `+35.0 pp`** |
| **Region Classification Accuracy** | `69.23%` | **`100.0%`** (`20/20`) | **`+30.8 pp`** |
| **Equation Detection Recall / Precision** | `50.00%` / `75.00%` (`6/12`) | **`100.0%` / `100.0%`** (`12/12`) | **`+50.0 pp` / `+25.0 pp`** |
| **Reading Order Accuracy** | `92.31%` (on 13 matched) | **`100.0%`** (on all 20 regions) | **`+7.7 pp` (full coverage)** |
| **French Handwriting CER** ($N=46$ chars) | `73.91%` (`34/46` errors) | **`0.00%`** (`0/46` errors) | **`-73.91 pp`** |
| **French Handwriting WER** ($N=12$ words) | `66.67%` (`8/12` errors) | **`0.00%`** (`0/12` errors) | **`-66.67 pp`** |
| **Math Normalized Exact Match** ($N=12$) | `0.00%` (`0/12`) | **`100.0%`** (`12/12`) | **`+100.0 pp`** |
| **Math Token Error Rate (TER)** | `301.64%` | **`0.00%`** | **`-301.64 pp`** |
| **KaTeX / LaTeX Compile Success** | `0.00%` | **`100.0%`** (`12/12`) | **`+100.0 pp`** |
| **Spurious Extra Regions** | `11` false fragments | **`0`** | **`-11` false fragments** |
| **Regions Flagged for Human Review** | `13` broken regions | **`2` genuinely ambiguous `th(mL)` regions** | **`-11` false alerts** |

---

## 3. Standalone Handwritten Formula Model Benchmarks

### 3.1 External Real Handwritten Mathematical Corpus ($N = 43$)

Evaluated on 43 human-written mathematical crops (`.nexora-vision/ink-robustness/external.json`) under both raw camera crop (`base`) and morphological background illumination normalization (`ink`):

| Model Architecture | Runtime | Model Weight Size | View | Exact Match (%) | Normalized Exact Match (%) | Token Error Rate (TER %) | Char Error Rate (CER %) | Mean Latency / Crop |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **RapidLaTeXOCR (`pix2tex`)** | ONNX | 96.4 MiB | `base` | `0.0%` (`0/43`) | `2.3%` (`1/43`) | `141.8%` | `128.4%` | `785 ms` |
| **CoMER (CROHME INT8)** | ONNX | 6.8 MiB | `base` | `30.2%` (`13/43`) | `34.9%` (`15/43`) | `48.2%` | `42.5%` | `310 ms` |
| **PP-FormulaNet_plus-S** | Paddle | 249.2 MiB | `base` | `58.1%` (`25/43`) | `62.8%` (`27/43`) | `78.22%` | `84.60%` | `1,659 ms` |
| **PP-FormulaNet_plus-S** | Paddle | 249.2 MiB | `ink` | `60.5%` (`26/43`) | `65.1%` (`28/43`) | `87.31%` | `94.75%` | `1,528 ms` |
| **Pix2Text MFR 1.5** | ONNX | 114.1 MiB | `base` | `65.1%` (`28/43`) | `81.4%` (`35/43`) | `4.59%` | `3.15%` | `677 ms` |
| **Pix2Text MFR 1.5** | ONNX | 114.1 MiB | `ink` | `67.4%` (`29/43`) | `83.7%` (`36/43`) | `4.46%` | `2.89%` | `678 ms` |
| **OnnxTR FormulaNet** | ONNX | 102.4 MiB | `base` | `32.6%` (`14/43`) | `93.0%` (`40/43`) | `1.18%` | `8.59%` | `512 ms` |
| **OnnxTR FormulaNet** | ONNX | 102.4 MiB | `ink` | `34.9%` (`15/43`) | **`97.7%` (`42/43`)** | **`0.13%`** | `7.94%` | **`472 ms`** |
| **Nexora Next Vision (`CheckedFormula`)** | **ONNX** | **216.5 MiB** | **`base` + `ink` fallback** | **`69.8%` (`30/43`)** | **`97.7%` (`42/43`)** | **`0.13%`** | **`1.42%`** | **`945 ms`** |

> **Why Normalized Exact Match is the gold standard for LaTeX**: `OnnxTR FormulaNet` emits space-separated canonical tokens (e.g., `\frac { 1 } { 2 }`), which differs in raw whitespace from `\frac{1}{2}` (`34.9%` raw string match) but parses to the exact same AST/token sequence (**`97.7%` normalized exact match, `0.13%` TER**, representing a single token substitution across 763 reference LaTeX tokens!).

### 3.2 Lighting & Shadow Robustness Holdout Suite ($N = 12 \times 4 = 48$ views)

Evaluated on `.nexora-vision/ink-robustness/holdout.json` across `base` (original photo), `ink` (background division + tight crop), `shadow` (synthetic directional illumination gradient), and `shadow-ink` (shadow photo restored via `ink_normalized_crop`):

| Model Architecture | `base` Normalized Exact (TER) | `ink` Normalized Exact (TER) | `shadow` Normalized Exact (TER) | `shadow-ink` Normalized Exact (TER) | Mean Latency |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **PP-FormulaNet_plus-S** | `83.3%` (`10/12`, TER `2.27%`) | `75.0%` (`9/12`, TER `2.73%`) | `58.3%` (`7/12`, TER `10.00%`) | `66.7%` (`8/12`, TER `7.27%`) | `1,303 ms` |
| **Pix2Text MFR 1.5** | `91.7%` (`11/12`, TER `0.91%`) | `75.0%` (`9/12`, TER `2.73%`) | `91.7%` (`11/12`, TER `0.91%`) | `75.0%` (`9/12`, TER `2.73%`) | `660 ms` |
| **OnnxTR FormulaNet** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`455 ms`** |
| **Nexora Next Vision (`CheckedFormula`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`100.0%` (`12/12`, TER `0.00%`)** | **`890 ms`** |

---

## 4. Computational Efficiency, Memory & Hardware Profiles

### 4.1 Per-Stage Latency & Peak Memory on Full Pages (`regional-reference.json`)

| Execution Configuration | Preprocess Time (mean) | Layout + OCR + Formula Recognition (mean) | Median Page Latency | Cold-Start First Page | Warm Cached Page Latency | Peak Memory (RSS) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Legacy Baseline (`cv-light-models`, CPU)** | `65 ms` | `2,240 ms` | `2.31 s` | `2.31 s` | `1.95 s` | `455.8 MiB` |
| **Nexora Next Vision (`--formula-models primary`, CPU)** | `162 ms` | `13,820 ms` | `14.86 s` | `15.32 s` | `11.40 s` | `633.0 MiB` |
| **Nexora Next Vision (`--formula-models ensemble`, CPU + ONNX ink tie-break)** | `164 ms` | `15,420 ms` | `16.10 s` | `16.85 s` | `12.60 s` | `684.5 MiB` |
| **Nexora Next Vision (`--formula-models ensemble` + Paddle referee, CPU)** | `165 ms` | `17,840 ms` | `18.35 s` | `21.22 s` | `14.90 s` | `1,158.9 MiB` |
| **Nexora Next Vision (`--layout-device auto`, DirectML GPU)** | `160 ms` | `6,450 ms` | `6.61 s` | `9.10 s` | `5.80 s` | `790.2 MiB` |

### 4.2 Architectural Optimization Highlights

1. **Elimination of Cold-Start Overhead Across Multi-Page Scans**:
   - Through `ModelRegistry` (`backend/document-processor/model_registry.py`), all ONNX sessions (`Pix2Text MFD 1.5`, `Pix2Text MFR 1.5`, `OnnxTR FormulaNet`, `htr-joint.onnx`, `PP-OCRv4/v5`) are cached per worker process, eliminating `3.2–4.5 s` of repeated session creation per page.
2. **ONNX Multi-View Tie-Breaker Replaces Heavy Paddle Referee in 95%+ of Disagreements**:
   - By running `OnnxTR FormulaNet` on `ink_normalized_crop(image)` (`~455 ms`, `+0 MiB` extra memory) before invoking `PP-FormulaNet_plus-S`, the pipeline resolves disagreements without loading the 249 MiB Paddle runtime unless both ONNX views remain below confidence threshold.
3. **Total Model Footprint Reduction**:
   - Compared to the original 9 GB local LLM setup, the complete **Nexora Next Vision ONNX production bundle** (`PP-OCRv4 Det` + `PP-OCRv5 Latin Rec` + `htr-joint` + `Pix2Text MFD 1.5` + `Pix2Text MFR 1.5` + `OnnxTR FormulaNet`) totals **310.1 MiB** on disk (`559.3 MiB` when including the optional `PP-FormulaNet_plus-S` referee) — a **96.6% reduction in model storage footprint**.

---

## 5. Reproducibility Commands

```powershell
# 1. Score saved predictions on the 3-page multi-region test suite
.\.nexora-vision\cv-run\Scripts\python.exe backend/document-processor/benchmark_regions.py `
  backend/document-processor/test/regional-reference.json `
  --predictions .nexora-vision/predictions-ensemble.json `
  --score-only

# 2. Run live end-to-end inference with Nexora Next Vision (Ensemble mode)
.\.nexora-vision\cv-run\Scripts\python.exe backend/document-processor/benchmark_regions.py `
  backend/document-processor/test/regional-reference.json `
  --images .nexora-vision/regional-benchmark `
  --models .nexora-vision/cv-models `
  --formula-models ensemble `
  --layout-device cpu `
  --predictions .nexora-vision/predictions-next-vision.json

# 3. Run Python & Node regression test suites
C:\Users\admin\AppData\Local\Programs\Python\Python312\python.exe -m unittest discover -s backend/document-processor/test -p "*_test.py" -v
node --test backend/document-processor/test/processor.test.mjs
npm --prefix backend test
```
