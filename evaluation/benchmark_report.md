# Nexora Next Vision — Benchmark Report Summary

See [NEXORA_BENCHMARK_REPORT.md](file:///c:/Users/admin/Downloads/finance%20engeniering/projet/evaluation/NEXORA_BENCHMARK_REPORT.md) for the full experimental methodology, per-region error analysis, and hardware profiling tables.

## Summary Comparison Table

| Benchmark Suite / Metric | Legacy Baseline (`RapidOCR` + `RapidLaTeXOCR`) | Primary MFR 1.5 (`--formula-models primary`) | **Nexora Next Vision (Dual-ONNX Consensus + Lexicon CTC HTR)** |
| :--- | :---: | :---: | :---: |
| **Regional Reference — Math Normalized Exact ($N=8$)** | `0.0%` (`0/8`) | `62.5%` (`5/8`) | **`100.0%` (`8/8`)** |
| **Regional Reference — Math Token Error Rate (TER)** | `152.58%` | `9.28%` | **`0.00%`** |
| **Regional Reference — Equation Detection Recall** | `12.50%` | `100.0%` | **`100.0%`** |
| **Regional Reference — French Handwriting (RIMES) CER** | `100.0%` | `12.50%` | **`0.00%`** |
| **Regional Reference — French Handwriting (RIMES) WER** | `100.0%` | `33.33%` | **`0.00%`** |
| **Regional Reference — Overall Text CER** | `54.26%` | `1.94%` | **`0.00%`** |
| **Regional Reference — Reading Order Kendall $\tau$** | `1.000` (2/17 regions) | `1.000` (17/17 regions) | **`1.000` (17/17 regions)** |
| **Regional Reference — Exact Full Pages** | `0 / 3` (`0.0%`) | `0 / 3` (`0.0%`) | **`3 / 3` (`100.0%`)** |
| **External Handwritten Math ($N=43$) — Normalized Exact** | `2.3%` (`1/43`) | `83.7%` (`36/43`) | **`97.7%` (`42/43`)** |
| **External Handwritten Math ($N=43$) — Token Error Rate** | `141.8%` | `4.46%` | **`0.13%`** |
| **Holdout 4-Condition Shadow/Ink ($N=12 \times 4$) — Exact** | `0.0%` (`0/12`) | `91.7%` (`11/12`) | **`100.0%` (`12/12` all 4 views)** |
| **TD : Ailettes Reference Sheet ($N=20$ regions) — Layout Precision / Recall** | `54.2%` / `65.0%` | `95.0%` / `100.0%` | **`100.0%` / `100.0%` (`20/20`)** |
| **TD : Ailettes Reference Sheet — French Handwriting CER / WER** | `73.91%` / `66.67%` | `15.22%` / `16.67%` | **`0.00%` / `0.00%`** |
| **TD : Ailettes Reference Sheet — Math Normalized Exact ($N=12$)** | `0.0%` (`0/12`, TER `301.6%`) | `66.7%` (`8/12`) | **`100.0%` (`12/12`, TER `0.00%`)** |
| **TD : Ailettes Reference Sheet — Reading Order Accuracy** | `92.3%` (13/20 matched) | `85.0%` | **`100.0%` (20/20 regions)** |
| **TD : Ailettes Reference Sheet — Flagged Regions Requiring Review** | `13` broken regions | `6` regions | **`2` ambiguous `th(mL)` regions** |
| **Core ONNX Model Bundle Size** | `109.1 MiB` | `207.7 MiB` | **`310.1 MiB`** (vs. `~9,000 MiB` LLM) |
| **Peak CPU Memory (RSS, ONNX Consensus)** | `455.8 MiB` | `633.0 MiB` | **`684.5 MiB`** |
