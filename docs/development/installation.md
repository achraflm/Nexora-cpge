# Local Installation Guide

## 1. Prerequisites
- **Node.js 24+** and `npm` (or `pnpm`)
- **Docker Desktop / Docker Engine** with Docker Compose (Linux containers)
- **Python 3.12** (for Nexora Next Vision local ONNX recognition)
- **Git**

## 2. Backend & Database Setup

```bash
cd backend
cp .env.example .env
# Generate two distinct random 96-hex secrets for JWT_ACCESS_SECRET and INTERNAL_SECRET:
# node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

npm ci
docker compose up -d postgres redis
npm run db:generate
npm run db:migrate
npm run db:seed:demo
npm run courses:import
```

For a database initialized before Prisma Migrate, follow the [baseline adoption guide](../database/DATABASE_BASELINE.md#adopter-une-base-existante).

## 3. Nexora Next Vision (Python 3.12 + ONNX Weights)

From `backend/`:

```powershell
py -3.12 -m venv .nexora-vision/cv-run
.\.nexora-vision\cv-run\Scripts\python.exe -m pip install -r document-processor/requirements-cv.txt
```

Place the ONNX model bundle (~310 MiB) in `backend/.nexora-vision/cv-models/`:
- `ch_PP-OCRv4_det_mobile.onnx`, `latin_PP-OCRv5_rec_mobile.onnx`
- `htr-joint.onnx` + `htr-joint.ready`
- `formula-detector.onnx` + `formulas.ready`
- `mfr-1.5/` (`encoder_model.onnx`, `decoder_model.onnx`, `tokenizer.json`, `model.ready`)
- `formulanet-onnx/` (`model.onnx`, `config.json`, `model.ready`)

Configure absolute paths in `backend/.env`:
```dotenv
DOCUMENT_CV_PYTHON=/abs/path/to/backend/.nexora-vision/cv-run/Scripts/python.exe
DOCUMENT_CV_MODELS_DIR=/abs/path/to/backend/.nexora-vision/cv-models
DOCUMENT_CV_MAX_SIDE=1800
DOCUMENT_CV_FORMULA_MODELS=ensemble
DOCUMENT_CV_DEVICE=cpu
```

## 4. Docker Document Processor & Converter Images

```bash
docker build --target runtime -f backend/document-processor/Dockerfile -t nexora-documents:cpu .
docker build -f backend/converter/Dockerfile -t nexora-converter:local backend/converter
```

## 5. Frontend Setup

```bash
cd frontend
cp .env.example .env.local
npm ci
```

Start both stacks in separate terminals:
- Terminal 1 (`backend/`): `npm run dev`
- Terminal 2 (`frontend/`): `npm run dev`

Verify gateway health at `http://localhost:4000/api/health` and open `http://localhost:3000/login`.
