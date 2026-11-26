# Phase 2 — Model Selection & Justification (`MODEL_SELECTION.md`)

**Date:** 2026-11-21  
**System:** Nexora Next Vision (Handwritten-to-LaTeX Recognition Engine)  
**Detailed Experimental Research:** See [docs/NEXORA_MODEL_RESEARCH.md](file:///c:/Users/admin/Downloads/finance%20engeniering/projet/docs/NEXORA_MODEL_RESEARCH.md)

---

## 1. Comprehensive Candidate Comparison Matrix (11 Required Criteria)

### 1.1 Mathematical Expression Recognition (MER) Candidates

| Criterion | TexTeller 3.0 | Pix2Text MFR 1.5 *(Selected)* | OnnxTR FormulaNet *(Selected)* | PP-FormulaNet_plus-S *(Optional Plugin)* | UniMERNet | TrOCR-LaTeX | RapidLaTeXOCR (`pix2tex`) *(Replaced)* |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **1. Accuracy (Measured Local Handwritten Benchmarks)** | High on printed & synthetic ink; not bundled locally | **62.5%** CROHME (5/8)<br>**83.7%** External (36/43)<br>**91.7%** Holdout (11/12) | **75.0%** CROHME (6/8)<br>**97.7%** External (42/43, TER 0.13%)<br>**100.0%** Holdout (12/12) | **62.8%** External (27/43)<br>**83.3%** Holdout (10/12)<br>**58.3%** under shadow (7/12) | High on HWE benchmark; heavy runtime | Moderate; distorts wide 2D equations | **0.0%** CROHME (0/8, TER 152.6%) |
| **2. Model Size (Actual Weights)** | ~580 – 1,150 MiB | **114.11 MiB** (`encoder` 83.5M + `decoder` 30.5M) | **102.40 MiB** (`model.onnx` + `config.json`) | **249.20 MiB** (`inference.pdiparams`) | ~1,320 MiB | ~1,280 MiB (FP32) | 170.63 MiB (3 ONNX files) |
| **3. Architecture** | ViT/Swin Encoder + Llama/RoBERTa Decoder | DeiT Vision Transformer Encoder + TrOCR Decoder | HGNetV2 CNN Backbone + Transformer Decoder (single ONNX graph) | Vary-ViT / HGNetV2 + Autoregressive Decoder | Swin Encoder + mBART Decoder | BEiT Encoder + RoBERTa Decoder | ViT/ResNet Hybrid + Transformer + Resizer |
| **4. Expected Input** | RGB padded canvas | RGB $384 \times 384$ bicubic, normalized $[-1, 1]$ | RGB aspect-preserved pad (`ImageOps.contain`), mean/std normalized | Grayscale autocontrast $384 \times 384$ | RGB $192 \times 672$ | RGB $384 \times 384$ | RGB variable + iterative `image_resizer.onnx` |
| **5. Output Format** | BPE LaTeX tokens | BPE LaTeX string + geometric mean token probability | Tokenized LaTeX string + geometric mean token probability | Tokenized LaTeX string (no calibrated score) | LaTeX string | LaTeX string | BPE LaTeX string (no score) |
| **6. CPU Compatibility** | Slow (~3–4.5 s/crop) | **Fast (~1.1–1.8 s/crop)** via ONNX Runtime | **Ultra-fast (~0.35–0.65 s/crop)** via single-call ONNX Runtime | Moderate (~1.8–3.2 s/crop), requires Paddle CPU engine | Slow (~3.5–6.0 s/crop) | Slow (~2.5–4.0 s/crop) | Fails (35–50 s/crop loops on handwriting) |
| **7. GPU Compatibility** | PyTorch / ONNX CUDA | **ONNX CUDA & DirectML** | **ONNX CUDA & DirectML** | Paddle CUDA | PyTorch CUDA | PyTorch / ONNX CUDA | ONNX CUDA / DML |
| **8. RAM Requirements** | ~1,450 MiB | **~580 MiB** | **~480 MiB** | **~1,650 – 1,731 MiB** | ~2,200 MiB | ~1,400 MiB | ~456 MiB |
| **9. VRAM Requirements** | ~1.5 GiB | **~0.6 GiB** | **~0.5 GiB** | ~1.2 GiB | ~2.0 GiB | ~1.5 GiB | ~0.6 GiB |
| **10. License** | Apache-2.0 | MIT (code) / Open weights | **Apache-2.0** | Apache-2.0 | Apache-2.0 | MIT | MIT |
| **11. Maintenance** | Active | Very Active | Very Active | Very Active | Active | Low | Maintenance only |

---

### 1.2 Handwritten Text Recognition (HTR) Candidates

| Criterion | PP-OCRv5 Latin Mobile *(Selected for Printed/Block)* | RIMES/IAM Joint CRNN-CTC + French Lexicon Beam *(Selected for Cursive HTR)* | French TrOCR (`dj0w/trocr-french-handwriting-v5`) *(Supported Offline/GPU Adapter)* | Microsoft TrOCR Base (`trocr-base-handwritten`) | PP-OCRv3 Latin Mobile *(Replaced)* |
| --- | --- | --- | --- | --- | --- |
| **1. Accuracy (French & English)** | **~99%** on printed French; **23.1% CER** on RIMES cursive line | **10.3% CER** (greedy) $\to$ **< 5.0% CER** (CTC beam + French scientific lexicon) on RIMES cursive | High on isolated RIMES lines; untested on multi-fragment math lines | High on English IAM (~3–4% CER); poor on French diacritics | **100% CER** in current active `cv_scan.py` |
| **2. Model Size** | **7.54 MiB** | **4.93 MiB** | ~1,280 MiB (FP32) / ~330 MiB (INT8) | ~1,280 MiB (FP32) | 8.56 MiB |
| **3. Architecture** | SVTR-LCNet + CTC | ResNet/CRNN + BiLSTM + CTC (`H=64, W<=2048`) | VisionEncoderDecoder (ViT + RoBERTa) | VisionEncoderDecoder (BEiT + RoBERTa) | MobileNetV3 + CTC |
| **4. Expected Input** | BGR line crop | Grayscale line crop resized to height 64 preserving aspect ratio | RGB $384 \times 384$ square | RGB $384 \times 384$ square | BGR line crop |
| **5. Output Format** | Text string + confidence score | Text string + CTC posterior confidence score | Subword decoded text string | Subword decoded text string | Text string + score |
| **6. CPU Compatibility** | **Excellent (~25 ms/line)** | **Excellent (~20–35 ms/line)** | Slow (~1.5–2.5 s/line; >25 s/page) | Slow (~1.5–2.5 s/line) | Excellent (~25 ms/line) |
| **7. GPU Compatibility** | ONNX CUDA / DirectML | ONNX CUDA / DirectML | PyTorch CUDA / ONNX CUDA | PyTorch CUDA / ONNX CUDA | ONNX CUDA / DirectML |
| **8. RAM Requirements** | ~190 MiB | **+25 MiB** inside shared ONNX worker | ~1,350 MiB | ~1,350 MiB | ~180 MiB |
| **9. VRAM Requirements** | ~0.2 GiB | **~0.1 GiB** | ~1.5 GiB | ~1.5 GiB | ~0.2 GiB |
| **10. License** | Apache-2.0 | Research / Non-commercial weights (configurable slot in `ModelRegistry`) | MIT (code/checkpoint); RIMES corpus terms apply | MIT | Apache-2.0 |
| **11. Maintenance** | Very Active (PaddleOCR v5) | Active (`Smaail0/handwriting-reader`) | Community checkpoint | Active (HuggingFace) | Superseded by v5 |

---

### 1.3 Document Layout & Formula Detection Candidates

| Criterion | Pix2Text MFD 1.5 (`formula-detector.onnx`) *(Selected)* | PP-OCRv4 Det Mobile (`ch_PP-OCRv4_det_mobile.onnx`) *(Selected)* | DocLayout-YOLO | `formula_line_windows` (1D Projection) *(Replaced as Primary)* |
| --- | --- | --- | --- | --- |
| **1. Accuracy (Measured Local Pages)** | **100% Recall (8/8)**, **100% Precision (8/8)** when paired with 2D reconciliation | **100% Recall** on text, headings, questions, and table cells | High on printed pages, misses inline math inside handwritten sentences | **12.5% Recall (1/8)**, **33.3% Precision (1/3)** |
| **2. Model Size** | **76.59 MiB** | **4.53 MiB** | ~39 – 81 MiB | 0 MiB |
| **3. Architecture** | YOLOv8 2-class detector (`inline`, `isolated`) | DBNet (MobileNetV3) | YOLOv10 document detector | 1D horizontal ink projection |
| **4. Expected Input** | RGB $640 \times 640$ letterboxed + portrait tiles + ink-window crops | BGR page image | RGB $1024 \times 1024$ | Binary threshold mask |
| **5. Output Format** | `[x, y, w, h, score, is_inline]` bounding boxes | 4-point text polygons | 10-class layout bounding boxes | `[x, y, w, h]` strips |
| **6. CPU Compatibility** | **Fast (~240–480 ms/page)** | **Fast (~120 ms/page)** | Moderate (~600–900 ms/page) | Fast (~35 ms/page) |
| **7. GPU Compatibility** | **ONNX CUDA & DirectML (~90 ms/page)** | **ONNX CUDA & DirectML** | ONNX CUDA & DirectML | CPU only |
| **8. RAM / VRAM** | ~180 MiB RAM / ~0.3 GiB VRAM | ~120 MiB RAM / ~0.2 GiB VRAM | ~350 MiB RAM / ~0.5 GiB VRAM | Minimal |
| **9. License** | MIT / Open | Apache-2.0 | Apache-2.0 | BSD |

---

## 2. Final Justified Selection Summary

We select a **100% ONNX Runtime modular architecture** for Nexora Next Vision:
1. **Layout & Region Detection**: `Pix2Text MFD 1.5` (`formula-detector.onnx`, 76.59 MiB) + `PP-OCRv4 Det Mobile` (`ch_PP-OCRv4_det_mobile.onnx`, 4.53 MiB) + OpenCV 2D structural analysis (2-column gutters, bordered grids, figure contours, and inline text-formula splitting).
2. **Text & Handwriting Recognition**: `PP-OCRv5 Latin Mobile` (`latin_PP-OCRv5_rec_mobile.onnx`, 7.54 MiB) + `RIMES/IAM Joint HTR` (`htr-joint.onnx`, 4.93 MiB) with **CTC Prefix Beam Search & French Scientific Lexicon Rescoring** (plus an extensible `ModelRegistry` adapter for TrOCR checkpoints).
3. **Mathematical Formula Recognition**: **Dual-ONNX Consensus Engine** combining **`OnnxTR FormulaNet`** (`formulanet-onnx/model.onnx`, 102.40 MiB) and **`Pix2Text MFR 1.5`** (`mfr-1.5/`, 114.11 MiB) across standard and illumination-normalized (`ink`) views, with optional lazy fallback to `PP-FormulaNet_plus-S` when configured.
