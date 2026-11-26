# Corpus scientifique français

Le premier corpus reproductible décrit trois pages d'essai composées à partir de huit expressions manuscrites CROHME, d'une ligne publiée de RIMES et de titres, d'un tableau et d'une figure ajoutés. Le manifeste versionné donne des références annotées manuellement. Les images restent dans un dossier local avec les sources et leurs conditions de réutilisation.

| Corpus | Usage | Droits et écart avec la cible |
| --- | --- | --- |
| IAM | Reconnaissance de lignes manuscrites et comparaison à TrOCR | Anglais et accès sous les conditions IAM. Le français scientifique exige un corpus complémentaire. [IAM](https://fki.tic.heia-fr.ch/databases/iam-handwriting-database) |
| RIMES | Lignes manuscrites françaises et ponctuation | Correspondance administrative en français. Vérifier les conditions d'accès du lot utilisé avant copie ou entraînement. L'exemple de référence provient de la diapositive 7. [Publication source](https://grce.labri.fr/files/denis.pdf#page=7) |
| CROHME historique | Formules et structures avec référence LaTeX ou InkML | Usage académique et de recherche non commercial selon les organisateurs. Les tracés rasterisés diffèrent des photos de copies. [Organisateurs CROHME](https://www.isical.ac.in/~crohme/CROHME_data.html) |
| MathWriting | Symboles et expressions manuscrites avec séparation fournie | Données CC BY-NC-SA 4.0. Les tracés numériques apportent peu de bruit de papier. Conserver les liens d'origine entre tracés et variantes synthétiques. [Corpus officiel](https://github.com/google-research/google-research/tree/master/mathwriting) |
| Im2LaTeX | Diagnostic sur formules imprimées et préentraînement éventuel | Vérifier les conditions des archives et articles sources séparément de la licence du code. Confirme surtout la lecture des formules imprimées. [Travail d’origine](https://github.com/harvardnlp/im2markup) |
| PubLayNet et DocLayNet | Préentraînement et détection de titres, figures et tableaux | Principalement documents imprimés. PubLayNet publie ses conditions de données séparément de celles des modèles. DocLayNet indique CDLA-Permissive-1.0. [Conditions PubLayNet](https://github.com/ibm-aur-nlp/PubLayNet/blob/master/LICENSE.md) · [Fiche DocLayNet](https://huggingface.co/datasets/docling-project/DocLayNet) |

## Annotation et séparation

Le JSON du manifeste contient `schema_version` et un tableau `pages`. Chaque page référence le document, un groupe d'auteur pseudonyme, le lot, le type du document, la provenance, les droits, le fichier et les dimensions en pixels. Chaque région porte un identifiant, un type, l'ordre et une boîte `[x, y, largeur, hauteur]` de la page orientée. Indiquer `handwritten: true` pour les lignes manuscrites. Les équations utilisent `latex`, le texte utilise `text`. Une page partiellement annotée peut déclarer les types exhaustifs dans `scope`. Inclure titres, numéros de questions, légendes, unités et tableaux dans les annotations du corpus CPGE. Un tableau peut fournir le texte cellule par cellule via des lignes séparées par des retours et des cellules séparées par `|`.

L'annotateur recadre les régions dans le lecteur ou dans un outil d'image, relit la source, puis transcrit les chiffres, les signes et l'indice. Un second annotateur relit les cas ambigus. Écarter les régions illisibles du lot d'entraînement ou réserver une catégorie de diagnostic distincte. Fractionner train, validation et test par document d'origine et groupe d'auteur, avant tout recadrage ou augmentation. Le validateur détecte les doublons binaires inter-lots et les conflits d'auteur et de document. La revue manuelle doit aussi rechercher les photos répétées, les versions recompressées et les copies issues du même énoncé.

```powershell
python backend/document-processor/corpus.py backend/document-processor/test/regional-reference.json --images .nexora-vision/recognition-test
```

Ajouter `--previews dossier-de-revue` pour générer des pages annotées et un index, dans un nouveau dossier local. Les images produites héritent des conditions du corpus source.

Collecter les futurs cours et TD sur consentement explicite, avec des conditions compatibles avec le but d'entraînement, des profils de mise en page variés et un lot de test gelé. Les corrections privées restent dans PostgreSQL. Un export vers le corpus requiert une action distincte, une preuve de consentement, la suppression des identifiants personnels et un moyen de retirer les exemples avant un entraînement ultérieur.
