# Coding Conventions & Engineering Standards

## 1. TypeScript (Frontend, Backend, Shared)
- **Strict Typing**: Avoid `any`; share cross-stack types through `shared/digitization/contracts.ts` and `shared/academic/`.
- **Input Validation**: Validate every external HTTP payload and JSON block array with `zod` (`z.strictObject`), rejecting unknown properties and null bytes.
- **Error Handling**: Throw `HttpError(status, message)` in services; let `@cnc/common`'s `errorHandler` format HTTP responses consistently.
- **Security**:
  - Never log JWT secrets, passwords, or `INTERNAL_SECRET`.
  - Never construct raw SQL strings with user input; use Prisma parameterized queries.
  - Always scope private workspace queries by `(ownerId, id)`.
  - Never render unescaped user HTML or run KaTeX with `trust: true`.

## 2. Python (Nexora Next Vision)
- **Modular Separation**: Keep preprocessing (`cv_preprocess.py`), ONNX recognizers & consensus (`cv_models.py`), model caching (`model_registry.py`), geometry/reading order (`cv_regions.py`), and CLI orchestration (`cv_scan.py`) cleanly separated.
- **Lazy Native Imports**: Guard heavy C-extension imports (`onnxruntime`, `PIL`, `cv2`, `tokenizers`) inside functions/methods where appropriate so pure-Python and NumPy logic can be unit-tested in restricted sandboxes.
- **Honest Uncertainty**: Never silence model disagreements; always surface calibrated confidence (`review_score`) and `alternatives` when models disagree.
