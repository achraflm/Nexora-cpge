# Reconnaissance et évaluation — Nexora Next Vision

```mermaid
flowchart TD
  Source["Original vérifié (PDF / Photo)"] --> Pages["PDF.js ou prétraitement OpenCV (redressement + illumination)"]
  Pages --> Layout["Analyse de mise en page 2D (OpenCV + Pix2Text MFD 1.5)"]
  Layout --> Texte["PP-OCRv4 Det + PP-OCRv5 Latin + HTR Joint (CRNN-CTC + Lexique CPGE/RIMES)"]
  Layout --> Maths["Consensus Dual-ONNX (Pix2Text MFR 1.5 + OnnxTR FormulaNet + Multi-vue Ink)"]
  Layout --> Visuels["Tableaux et figures découpés"]
  Texte --> Structure["Ordonnancement 2D (colonnes + lignes mixtes texte/formule)"]
  Maths --> Structure
  Visuels --> Structure
  Structure --> Review["Nettoyage LaTeX, validation KaTeX et compilation TeX Live"]
```

## Architecture de reconnaissance

1. **Prétraitement adaptatif (`cv_preprocess.py`)** :
   - Détection et redressement perspectif de la feuille (`straighten_page_boundary`).
   - Normalisation morphologique de l’éclairage (`normalize_photo` et `ink_normalized_crop`) pour éliminer les ombres tout en préservant les traits fins, indices, exposants et barres de fraction.
2. **Détection de mise en page et de formules 2D (`cv_scan.py`, `cv_regions.py`)** :
   - Détection structurelle des tableaux (`detect_table_boxes`) et figures (`detect_figure_boxes`).
   - Détection 2D des formules isolées et en ligne via **Pix2Text MFD 1.5** (`formula-detector.onnx`) combinée aux fenêtres morphologiques multi-échelles (`w >= 0.045 * width`, `h <= 0.32 * height`), évitant la perte des formules courtes (ex. `\sqrt{15}`) et le découpage des grandes structures 2D.
   - Séparation des lignes mixtes français + mathématiques en ligne (`INLINE_MATH_INTRO` : `soit`, `avec`, `où`, `on a`, `pour tout`, `montrer que`, `calculer`).
3. **Reconnaissance du français manuscrit et imprimé (`cv_models.py`)** :
   - **PP-OCRv4 Det + PP-OCRv5 Latin Rec** pour le texte imprimé.
   - **HTR Joint (`htr-joint.onnx`, CRNN-CTC)** entraîné sur RIMES + IAM + KHATT, enrichi par un **décodage CTC guidé par lexique scientifique français (`rescore_french_handwriting`)** qui corrige les confusions cursives (`a/o`, `e/é/è`, `i/u`, `s/c`).
4. **Reconnaissance mathématique par consensus Dual-ONNX (`CheckedFormula`)** :
   - Lecteur primaire **Pix2Text MFR 1.5** (`mfr-1.5/`, ViT/DeiT encoder-decoder ONNX) associé au vérificateur haute précision **OnnxTR FormulaNet** (`formulanet-onnx/`, HGNetV2 encoder-decoder ONNX).
   - En cas de désaccord ou de faible confiance, une passe multi-vue sur `ink_normalized_crop` (ou l’arbitre optionnel `PP-FormulaNet_plus-S`) départage les lectures et expose les lectures alternatives pour la relecture étudiante.
5. **Registre de modèles et profils CPU / GPU (`model_registry.py`)** :
   - `ModelRegistry` maintient les sessions ONNX Runtime en cache par processus worker (`CPUExecutionProvider`, `CUDAExecutionProvider` ou `DmlExecutionProvider`).

Voir également :
- [Architecture technique complète](../ARCHITECTURE.md)
- [Sélection et justification des modèles](../MODEL_SELECTION.md)
- [Guide de déploiement](DEPLOYMENT_GUIDE.md)
- [Rapport d’évaluation complet](../../evaluation/NEXORA_BENCHMARK_REPORT.md)
