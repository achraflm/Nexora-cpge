# Reusable Technical Skills & Engineering Standards — Handwritten-to-LaTeX Pipeline

This document codifies the 8 specialized technical skills required for auditing, benchmarking, designing, implementing, and validating the Nexora CPGE Handwritten-to-LaTeX recognition system. It complements the workspace skill [SKILL.md](file:///c:/Users/admin/Downloads/finance%20engeniering/projet/.agents/skills/cnc-document-digitization/SKILL.md).

---

## Skill 1 — Computer Vision Researcher

### Responsibilities
- Evaluate pretrained OCR, HTR, and mathematical expression recognition (MER) architectures.
- Analyze encoder-decoder architectures (ViT/Swin/DeiT/HGNetV2/ConvNeXt encoders paired with autoregressive Transformer or RoBERTa/BART/OPT decoders, as well as CRNN-CTC architectures).
- Compare model capacity, input resolution sensitivity, receptive fields for 2D spatial structures, and computational complexity (FLOPs, parameter count, memory bandwidth).

### Operating Protocol
1. Never select a model based solely on README claims or printed-text benchmarks.
2. Verify the exact pretraining domain (printed vs. synthetic handwritten vs. real offline handwritten ink).
3. Inspect the actual ONNX/PyTorch graph inputs, preprocessing normalization (mean/std, aspect-ratio padding vs. distortion), and decoding strategy (greedy vs. beam search, repetition penalties).

---

## Skill 2 — Handwriting Recognition Specialist (HTR)

### Responsibilities
- Design and evaluate offline handwritten text recognition for French scientific coursework (CPGE mathematics, physics, chemistry, engineering sciences).
- Handle line segmentation, baseline skew, ascenders/descenders, diacritics (`é, è, ê, à, ù, ç, œ`), and mixed cursive/print styles.
- Compute Character Error Rate (CER) and Word Error Rate (WER) under Unicode NFC normalization.
- Enforce strict writer-independent evaluation splits.

### Operating Protocol
1. Separate line detection/segmentation from line transcription so each stage can be benchmarked independently.
2. Preserve aspect ratio during line resizing (pad horizontally rather than squashing long lines into fixed square tensors).
3. Measure CER/WER separately on printed text vs. cursive French handwriting.

---

## Skill 3 — Mathematical Expression Recognition Specialist (MER)

### Responsibilities
- Evaluate and integrate image-to-LaTeX models for 1D and 2D handwritten mathematical structures: fractions (`\frac`), radicals (`\sqrt`), integrals (`\int`, `\oint`, `\iint`), limits (`\lim_{x \to a}`), sums/products (`\sum`, `\prod`), matrices (`pmatrix`, `bmatrix`, `vmatrix`), piecewise functions (`cases`), subscripts/superscripts, and Greek/blackboard-bold symbols (`\mathbb{R}, \mathbb{N}, \mathbb{C}`).
- Analyze symbol confusion (e.g., `z`/`2`, `x`/`\times`, `\alpha`/`a`, `\theta`/`0`, `\in`/`\varepsilon`, `l`/`1`) and structural syntax errors (unbalanced braces, dropped superscripts, split numerators/denominators).

### Operating Protocol
1. Never slice 2D equations with 1D horizontal projection profiles that sever fraction bars, integral bounds, or limit underscripts.
2. Evaluate mathematical recognition at three levels:
   - **Token Error Rate (TER) / Normalized Edit Distance** on canonicalized LaTeX tokens.
   - **Normalized Exact Match (ExpRate)** ignoring purely cosmetic spacing macros (`\left`, `\right`, `\limits`, `\,`) while preserving all mathematical semantics.
   - **Structural Accuracy** verifying preservation of 2D operators (`\frac`, `\sqrt`, `\int`, `\lim`, `\sum`, `\begin{...}`).

---

## Skill 4 — ML Model Benchmarking Engineer

### Responsibilities
- Measure cold-start model loading time, per-crop and per-page latency (p50, p90, p95), and peak memory (CPU RSS and GPU VRAM).
- Compare execution runtimes (PyTorch vs. ONNX Runtime CPU vs. ONNX Runtime CUDA/DirectML) and quantization levels (FP32, FP16, dynamic INT8).
- Produce deterministic, reproducible benchmark reports in JSON and Markdown.

### Operating Protocol
1. Run all candidate models on the exact same frozen evaluation manifest and hardware constraints.
2. Record SHA-256 hashes of model weights, exact runtime versions, thread counts, and peak memory per invocation.
3. Log failure modes by category (segmentation error, symbol error, subscript/superscript error, structural LaTeX syntax error).

---

## Skill 5 — Dataset Engineer

### Responsibilities
- Curate, validate, and normalize open-source and domain-specific datasets (CROHME, Google MathWriting, IAM, RIMES, Im2LaTeX, CPGE handwritten pages).
- Render online digital ink (InkML / MathWriting normalized stroke sequences) into realistic offline images with controlled stroke width, resolution, and paper/illumination augmentation when needed.
- Enforce zero data leakage across `train`, `validation`, and `test` splits by `writer_id`, `document_id`, and image SHA-256 digest.

### Operating Protocol
1. Verify dataset licensing and commercial vs. research restrictions before downloading or integrating weights/data.
2. Do not download multi-gigabyte archives until a dataset's role in benchmarking or fine-tuning is justified.
3. Validate every manifest entry via automated schema and bounding-box checks.

---

## Skill 6 — ML Production Engineer

### Responsibilities
- Architect modular, replaceable inference pipelines (`Preprocessing -> Layout/Segmentation -> HTR / Formula Recognition -> Reconstruction -> Validation`).
- Implement lazy model loading, persistent worker model caching (avoiding subprocess cold-start reloads on every page), and configurable execution providers (`CPUExecutionProvider`, `CUDAExecutionProvider`).
- Keep model weights strictly external to Git and application source bundles.
- Optimize Docker containers for security, minimal image size, and predictable resource limits.

### Operating Protocol
1. Every model must implement a typed abstract interface (`TextRecognizer`, `FormulaRecognizer`, `LayoutDetector`) registered through a central `ModelRegistry`.
2. Ensure graceful degradation and clear diagnostic metadata when a region has low recognition confidence.

---

## Skill 7 — LaTeX Document Engineering

### Responsibilities
- Reconstruct multi-page documents preserving reading order, multi-column layouts, headings, numbered exercises (`Problème`, `Partie`, `Question 1.a)`), inline vs. display equations, tables, and cropped figures.
- Validate generated LaTeX using AST/token allowlists and KaTeX/XeLaTeX verification before compilation.
- Integrate cleanly with the existing isolated XeLaTeX compiler without introducing security vulnerabilities (no shell-escape, path traversal protection, resource limits).

### Operating Protocol
1. Never confuse LaTeX compilation success with recognition accuracy—an equation that fails validation or has low confidence must be flagged for user review rather than silently dropped or replaced by hallucinated tokens.
2. Maintain strict separation between raw prose (which must be TeX-escaped) and mathematical expressions (which must be syntax-validated).

---

## Skill 8 — Software Testing and Quality Assurance

### Responsibilities
- Maintain unit, integration, and regression test suites covering image preprocessing, layout reading order, HTR, formula recognition, LaTeX reconstruction, and PDF compilation.
- Build a golden regression benchmark dataset of 150–200 annotated samples (handwritten text, mathematical formulas, and mixed pages).
- Prevent accuracy, latency, or memory regressions across changes.

### Operating Protocol
1. Every pipeline change must pass automated unit tests, typechecks, and benchmark regression thresholds before being declared complete.
2. Report actual test execution outputs and honest limitations.
