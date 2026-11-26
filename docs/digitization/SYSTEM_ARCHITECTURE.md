# Architecture de la numérisation scientifique

Nexora conserve l'original privé, produit des pages de référence et publie un brouillon versionné. Le moteur OCR ne dépend pas d'une interface React. Le service utilise PostgreSQL et les entités `DigitalFolder`, `DigitalDocument`, `DigitalOriginal`, `DigitalPage`, `DigitalVersion` et `DigitalJob` existantes.

```mermaid
flowchart TD
    A["PDF ou photos"] --> B["Validation et stockage de l’original"]
    B --> C["File de travaux et bail PostgreSQL"]
    C --> D["Rasterisation PDF.js isolée ou décodage photo"]
    D --> E["Orientation EXIF, résolution, redressement, éclairage"]
    E --> F["Détection de régions et ordre de lecture"]
    F --> G["PP-OCR Latin et relecture HTR française"]
    F --> H["Détection et lecture des formules par modèles spécialisés"]
    F --> I["Détection de tableaux et recadrage des figures"]
    G --> J["Blocs structurés, scores, référence à la page"]
    H --> J
    I --> J
    J --> K["Comparaison et correction dans le lecteur KaTeX"]
    K --> L["Version validée et exports HTML, LaTeX, PDF"]
```

PDF.js rasterise les PDF envoyés au moteur local. Le moteur Python reconnaît chaque page avec les mêmes composants que pour les photos. La version et les aperçus sont publiés ensemble sous le bail du travail. La file renouvelle le bail, expose l'étape et rejette les résultats d'un worker expiré. Le lecteur demande des vignettes et des pages au fur et à mesure.

RapidOCR ONNX Runtime traite les lignes de texte latin. OpenCV propose les recadrages à partir de l’encre et repère les lignes de tableau et les colonnes. RapidLaTeXOCR dépose le LaTeX reconnu dans les blocs mathématiques. La décision d’accepter une notation reste dans le flux de relecture. Le [guide de déploiement](DEPLOYMENT_GUIDE.md) décrit les dépendances actives.
