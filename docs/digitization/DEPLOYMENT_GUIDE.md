# Déploiement de la numérisation — Nexora Next Vision

Nexora utilise Next.js pour l’interface, Node.js (`exam-submission-service`) pour l’orchestration des jobs, et un moteur Python local (`backend/document-processor/cv_scan.py`) piloté par **ModelRegistry** et **ONNX Runtime** (CPU par défaut, accélération GPU CUDA / DirectML optionnelle). PDF.js rastérise les PDF et TeX Live (`pdflatex` isolé dans Docker) compile les documents LaTeX validés.

## 1. Installation de l’environnement Python

Depuis la racine du projet, sous Windows (ou Linux) avec Python 3.12 :

```powershell
py -3.12 -m venv .nexora-vision/cv-run
.\.nexora-vision\cv-run\Scripts\python.exe -m pip install -r backend/document-processor/requirements-cv.txt
docker build --target runtime -f backend/document-processor/Dockerfile -t nexora-documents:cpu .
```

## 2. Organisation du répertoire des modèles (`.nexora-vision/cv-models`)

Le répertoire pointé par `DOCUMENT_CV_MODELS_DIR` contient les poids ONNX pré-entraînés suivants (~310 MiB pour le cœur ONNX) :

- `ch_PP-OCRv4_det_mobile.onnx` (4.5 MiB) — Détection de lignes de texte
- `latin_PP-OCRv5_rec_mobile.onnx` (7.5 MiB) — Reconnaissance de texte latin imprimé (ou `latin_PP-OCRv3_rec_mobile.onnx` en repli)
- `htr-joint.onnx` + `htr-joint.ready` (4.9 MiB) — Reconnaissance d’écriture manuscrite cursive (français RIMES / anglais IAM) avec rescoring lexical CTC
- `formula-detector.onnx` + `formulas.ready` (76.6 MiB) — Détecteur 2D de formules mathématiques **Pix2Text MFD 1.5**
- `mfr-1.5/` (`encoder_model.onnx`, `decoder_model.onnx`, `tokenizer.json`, `model.ready`, 114.1 MiB) — Lecteur de formules **Pix2Text MFR 1.5**
- `formulanet-onnx/` (`model.onnx`, `config.json`, `model.ready`, 102.4 MiB) — Lecteur de formules **OnnxTR FormulaNet**
- `plus-s/` *(optionnel, 249.2 MiB)* — Arbitre **PP-FormulaNet_plus-S**

## 3. Configuration (`backend/.env`)

Configurer `backend/.env` avec les chemins absolus et démarrer `npm run dev` dans `backend` :

```dotenv
DOCUMENT_CV_PYTHON=C:/chemin/projet/.nexora-vision/cv-run/Scripts/python.exe
DOCUMENT_CV_MODELS_DIR=C:/chemin/projet/.nexora-vision/cv-models
DOCUMENT_CV_MAX_SIDE=1800
DOCUMENT_CV_FORMULA_MODELS=ensemble
DOCUMENT_CV_DEVICE=cpu
DOCUMENT_PROCESSOR_IMAGE=nexora-documents:cpu
```

### Variables d’optimisation CPU / GPU

- `DOCUMENT_CV_FORMULA_MODELS` :
  - `ensemble` *(recommandé, par défaut)* : Active le consensus Dual-ONNX (`Pix2Text MFR 1.5` + `OnnxTR FormulaNet` + multi-vue `ink`), atteignant `100%` d’exactitude normalisée sur la suite de référence régionale et `97.7%` sur le corpus manuscrit externe.
  - `primary` : Exécute uniquement le modèle primaire pour réduire la latence CPU.
- `DOCUMENT_CV_DEVICE` :
  - `cpu` *(par défaut)* : Exécution déterministe sur CPU (`CPUExecutionProvider`).
  - `auto` : Active automatiquement `CUDAExecutionProvider` ou `DmlExecutionProvider` (DirectML sous Windows) si disponible, avec repli transparent sur CPU.
- `NEXORA_ORT_INTRA_THREADS` *(optionnel, défaut `2`)* : Nombre de threads intra-op par session ONNX Runtime.
