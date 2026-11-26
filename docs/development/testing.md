# Testing & Benchmark Verification Guide

## 1. Automated Test Suites

| Suite | Command | Coverage |
| :--- | :--- | :--- |
| **Python CV & Consensus Tests** | `python -m unittest discover -s backend/document-processor/test -p "*_test.py" -v` | French HTR lexicon rescoring, Dual-ONNX `CheckedFormula` consensus, derivation symbol harmonization, two-column vertical-band layout, `ModelRegistry`, corpus leakage guards. |
| **Node Document Processor Tests** | `node --test backend/document-processor/test/processor.test.mjs` | Multi-column inline LaTeX/HTML export, KaTeX hyperbolic validation, brace cleanup, PDF.js extraction, TeX injection protection. |
| **Backend Microservices Tests** | `npm --prefix backend test` | All 6 services: adaptive QCM scoring (6), analytics & Casablanca streak (8), auth registration/validation (3), catalog & resource publication (15), exam workspace/scans/leases/cvScanConfig (22). |
| **Frontend Workspace & SSR Tests** | `cd frontend && ..\backend\node_modules\.bin\tsx.cmd --tsconfig tsconfig.json --test tests/workspace-reader.test.tsx tests/pochette-flow.test.ts tests/pochette-navigation.test.ts tests/workspace-upload.test.ts tests/api-request.test.mjs` | Origin/CSRF guards, upload limits, pochette ordering, multi-column KaTeX SSR, uncertain draft crop rendering, ReviewEditor alternatives. |
| **TypeScript Typechecks** | `npm --prefix backend run typecheck` and `npm --prefix frontend run typecheck` | Full static type safety across all 9 TypeScript projects. |

## 2. Reproducible CV Benchmarks

```powershell
# Score the permanent TD : Ailettes handwritten reference benchmark (20 regions)
python backend/document-processor/benchmark_regions.py `
  backend/document-processor/test/ailettes-reference.json `
  --predictions .nexora-vision/predictions-ailettes-next-vision.json `
  --score-only

# Run live end-to-end benchmark on the 3-page regional-reference suite (17 regions)
.\.nexora-vision\cv-run\Scripts\python.exe backend/document-processor/benchmark_regions.py `
  backend/document-processor/test/regional-reference.json `
  --images .nexora-vision/regional-benchmark `
  --models .nexora-vision/cv-models `
  --formula-models ensemble `
  --layout-device cpu `
  --predictions .nexora-vision/predictions-live.json
```
