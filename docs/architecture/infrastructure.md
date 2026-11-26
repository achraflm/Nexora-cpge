# Infrastructure Architecture

## 1. Local Development Infrastructure (`backend/compose.yaml`)

Docker Compose provisions three stateful backing services bound strictly to `127.0.0.1`:

| Service | Image | Local Port | Purpose |
| :--- | :--- | :---: | :--- |
| **`postgres`** | `postgres:16` | `127.0.0.1:5434` | Primary relational database hosting all 6 logical schemas (`nexora-postgres` volume). |
| **`redis`** | `redis:7-alpine` | `127.0.0.1:6379` | Reserved cache / rate-limit / pub-sub backing store. |
| **`minio`** | `minio/minio:latest` | `127.0.0.1:9000` (API) / `9001` (Console) | S3-compatible object storage for future externalized binary assets (`nexora-minio` volume). |

## 2. Isolated Execution Containers

### 2.1 Document Processor & XeLaTeX Compiler (`backend/document-processor/Dockerfile`)
- **Image Tag**: `nexora-documents:cpu` (or `nexora-documents:local`)
- **Contents**: Node.js 24 + PDF.js + KaTeX + TeX Live (`xelatex` / `pdflatex`) running as a non-root user with `--network=none`, `--read-only`, memory/CPU limits, and `--no-shell-escape`.
- **Purpose**: Safely rasterizes untrusted student PDFs and compiles generated `.tex` documents into PDFs without exposing the host filesystem or network.

### 2.2 Educational Resource Converter (`backend/converter/Dockerfile`)
- **Image Tag**: `nexora-converter:local`
- **Contents**: LibreOffice + Pandoc in an isolated container.
- **Purpose**: Converts admin-uploaded `.doc`, `.docx`, or `.tex` course resources into standardized PDFs for the catalog service.

## 3. Local Computer Vision Runtime (`.nexora-vision/`)
- **Python Environment**: Python 3.12 virtualenv (`.nexora-vision/cv-run`) with `onnxruntime`, `opencv-python`, `pillow`, `numpy`, `rapidocr`, and `tokenizers`.
- **Model Weights**: Stored outside application source code in `.nexora-vision/cv-models/` (~310 MiB core ONNX bundle) and configured via `DOCUMENT_CV_PYTHON` and `DOCUMENT_CV_MODELS_DIR`.
- **Hardware Profiles**: Runs deterministically on CPU (`CPUExecutionProvider`, 2 intra-op threads) with optional GPU acceleration (`CUDAExecutionProvider` or Windows `DmlExecutionProvider`) via `DOCUMENT_CV_DEVICE=auto`.
