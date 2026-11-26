# Numérisation image vers LaTeX sur CPU

Dans une pochette, l’import d’une image ou une photo déclenche la numérisation locale. Pour un PDF, déposer le document puis choisir **Numériser**. Le service conserve l’original et enregistre le brouillon dans la file de traitement habituelle. Les corrections, la validation et les exports PDF, HTML et LaTeX utilisent les versions existantes.

1. PDF.js prépare les pages PDF. Le moteur valide les images, redresse la page et renforce légèrement le contraste d’une copie de travail.
2. OpenCV localise les bandes d’encre, les colonnes, les tableaux et les illustrations. RapidOCR ONNX Runtime reconnaît les lignes de texte. RapidLaTeXOCR est chargé lorsque des zones mathématiques sont candidates.
3. Le serveur nettoie le LaTeX reconnu. KaTeX affiche les formules en mode tolérant et propose le recadrage lorsque le rendu indique une erreur. La validation et la compilation vérifient toujours la syntaxe.
4. Dans la fiche, **Comparer et corriger** permet de vérifier les résultats sur l’original. **Confirmer** conserve la version validée et les originaux privés.

Les formules en ligne mêlées à de la prose, l’écriture manuscrite et les documents photographiés restent sensibles à la qualité du cadrage et à la segmentation. [Installation du moteur CPU](DEPLOYMENT_GUIDE.md) · [Rapport d’évaluation](EVALUATION_REPORT.md)

