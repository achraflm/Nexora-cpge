# Qualité de la numérisation manuscrite

> Les comparatifs des anciens moteurs ci-dessous documentent une version historique. Pour le moteur actuel, voir le [déploiement CPU](DEPLOYMENT_GUIDE.md).

## Audit avant modification

Dans **Déposer mon travail**, le navigateur transmet une photo à `PUT /documents/:id/scan`. Le service stocke l'original, puis le worker local lance `cv_scan.py` pour les scans ONNX. L'autre parcours documentaire peut utiliser Pix2Text dans un conteneur. L'API renvoie le brouillon sous forme de blocs et le navigateur rend les équations avec KaTeX.

- Le moteur ONNX utilise PP-OCRv4 pour détecter les lignes et PP-OCRv5 Latin pour lire le texte. Il ne charge aucun modèle dédié à l'écriture manuscrite française.
- Pix2Text MFD 1.5 détecte les formules sur la page et sur deux zones recouvrantes pour les grandes pages en portrait. RapidLaTeXOCR lit les recadrages. Une règle fondée sur les caractères OCR transforme certaines égalités simples en LaTeX.
- Le prétraitement respecte l'orientation EXIF, limite le côté long à 2 300 pixels et réduit les variations d'éclairage. Il ne corrige pas l'inclinaison du contenu. Les formules utilisent les mêmes pixels prétraités que le texte.
- Les positions servent à trier les lignes de haut en bas. Les colonnes sont mélangées, les positions sont perdues à la sérialisation et aucun recadrage n'est accessible depuis un bloc du moteur natif. Seules les lignes de texte conservent un score OCR.
- Le lecteur de pochette affiche les équations centrées et montre le LaTeX brut si KaTeX échoue. Le flux rapide ne donne pas accès à l'éditeur régional du document, et sa confirmation supprime la photo.
- Le moteur natif ne représente ni les figures ni les tableaux. Le moteur Pix2Text en conteneur possède des adaptateurs distincts pour ces régions.

## Modèles et traitement actuels

**Pix2Text MFR 1.5** traduit uniquement les recadrages mathématiques en LaTeX. Il utilise un encodeur DeiT et un décodeur de formules ONNX. Le choix repose sur le test des huit recadrages CROHME ci-dessous. **PP-OCRv4 et PP-OCRv5 Latin** proposent les lignes de texte. Le modèle **HTR joint** de Smaail0, entraîné notamment sur le français de RIMES, relit des groupes de fragments de prose peu lisibles. Le score de sortie de chaque modèle reste un indicateur de reconnaissance et n'est pas une probabilité calibrée de correction. Les deux composants spécialisés s'exécutent sur le CPU, sans réseau pendant la numérisation. [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5) · [HTR joint](https://github.com/Smaail0/handwriting-reader)

**UniMERNet** publie une partition HWE consacrée au manuscrit et reste un candidat à mesurer sur une copie complète. Le **TrOCR français** de dj0w utilise des lignes RIMES et des données propres. Son inférence n'a pas été exécutée ici. Le modèle HTR sélectionné pèse environ 5 Mo dans son export ONNX. [UniMERNet](https://github.com/opendatalab/UniMERNet) · [TrOCR manuscrit français](https://huggingface.co/dj0w/trocr-french-handwriting-v5)

1. La photo d'origine reste stockée telle quelle. Une copie de travail applique l'orientation EXIF et le redressement d'une petite inclinaison si plusieurs traits donnent un angle concordant. La normalisation de l'éclairage réduit les ombres. Un seuillage adaptatif sert à localiser l'encre et les lignes de tableau. Les pixels des formules ne sont pas binarisés pour la reconnaissance.
2. Le détecteur examine la page et des zones d'encre plus serrées, séparées par une gouttière lorsque deux colonnes sont détectées. Cela permet de retrouver des symboles clairs mais petits dans la page complète. Les lignes de prose reconnues, les cellules de tableau et les artefacts de séparation sont filtrés avant le décodeur mathématique.
3. Le brouillon conserve les coordonnées normalisées, la page et la référence de recadrage, la section, la colonne, la ligne et le score quand le moteur en produit un. Les figures sont des recadrages de l'aperçu privé. Les tableaux avec un quadrillage détectable sont découpés en cellules. Les légendes courtes « Figure » ou « Schéma » sont rattachées à un dessin proche.
4. Le lecteur respecte l'ordre gauche puis droite d'un bloc à deux colonnes et garde les formules en ligne quand du texte les entoure. La vue de révision permet de comparer une région à l'original, de modifier le texte ou la formule et de changer le cadrage d'une figure. Sur petit écran, les colonnes se lisent l'une sous l'autre.
5. Le serveur vérifie les formules avec KaTeX et les commandes compatibles avec l'export avant la validation. Un brouillon peut conserver la transcription initiale pour l'éditeur. Le lecteur affiche un message de correction ou le recadrage disponible si le rendu échoue. Après confirmation, les octets de l'original et les aperçus restent privés.

## Installation des modèles spécialisés

Dans `DOCUMENT_CV_MODELS_DIR`, garder les poids PP-OCR et la détection Pix2Text MFD existants. Ajouter `encoder_model.onnx`, `decoder_model.onnx` et `tokenizer.json` dans `mfr-1.5/` à partir de la [révision MFR testée](https://huggingface.co/breezedeus/pix2text-mfr-1.5/tree/1cef9f0bdcd6a4c63df7de1311fb0894593340cc). Créer `mfr-1.5/model.ready` après vérification. Le moteur utilise RapidLaTeXOCR si MFR est absent et que les anciens poids sont présents.

Pour l'essai local, le poids `web/models/joint.onnx` de la [révision HTR testée](https://github.com/Smaail0/handwriting-reader/tree/a9dc71bd51c9112dc8dbe4348d2df68f6bedf4a3) est chargé sous `htr-joint.onnx` avec le fichier `htr-joint.ready`. Les poids téléchargés restent hors du dépôt. Leur auteur les réserve à la recherche et aux projets non commerciaux. L'activation est explicite pour chaque installation. Redémarrer le worker après mise à jour du code. [Conditions des poids HTR](https://github.com/Smaail0/handwriting-reader/blob/a9dc71bd51c9112dc8dbe4348d2df68f6bedf4a3/MODELS_LICENSE.md)

## Mesures locales

Le document et la sortie annoncés n'étaient pas disponibles. Le corpus de vérification comprend huit expressions manuscrites issues des tracés InkML de CROHME, une ligne cursive RIMES et deux pages composées à partir de ces tracés. La première page contient une séparation verticale et un tableau et une figure ajoutés à la composition. Les références transcrites sont dans `backend/document-processor/test/handwritten-reference.json`. Les numéros de fichiers correspondent aux tracés dans `src/33UpdatedINKML` du dépôt DPRL. La ligne française vient de la diapositive 7 du document de Denis Coquenet et al. [Tracés CROHME](https://github.com/DPRL/CROHME_2014/tree/master/src/33UpdatedINKML) · [Exemple RIMES](https://grce.labri.fr/files/denis.pdf#page=7)

| Mesure | Moteur précédent | Moteur actuel |
| --- | ---: | ---: |
| Expressions isolées identiques après normalisation | 0 sur 8 | 5 sur 8 |
| Expressions correctes sur les deux pages | 0 sur 5 | 4 sur 5 |
| Expressions de page acceptées par la validation LaTeX | 2 sur 7 produites | 5 sur 5 produites |
| CER de la ligne française au sein de la page | 9 sur 39 (23,1 %) | 4 sur 39 (10,3 %) |
| WER de cette ligne | 4 sur 9 (44,4 %) | 3 sur 9 (33,3 %) |
| Ordre colonne gauche puis droite | Entrelacé | Les deux colonnes sont séparées |
| Figure sur la première page | Aucun recadrage | 1 recadrage, IoU de 0,90 |
| Tableau sur la première page | Aucun tableau | 7 cellules sur 9 identiques, 2 différences de casse |

La normalisation des expressions ignore les espaces et les commandes d'espacement structurel `\left`, `\right` et `\limits`. Elle conserve les différences mathématiques. Des erreurs restent visibles sur une borne de limite, le différentiel d'une intégrale, des chiffres d'une fraction et la ponctuation d'une série. Le chronométrage des postes de test a donné environ 65 et 57 secondes pour les deux pages avant changement, puis 42 et 30 secondes après, en exécution locale avec d'autres tâches actives. Ces chiffres ne représentent pas le temps d'attente moyen du service.

Le test de l'API locale a traité les deux photos dans l'ordre, renvoyé les aperçus, puis vérifié séparément la correction d'une région dans une pochette, la validation et la restitution exacte de l'image privée. La compilation PDF dans Docker n'a pas été exécutée ici. Le moteur Docker local a refusé la connexion.

## Limites

La mesure française porte sur une seule ligne de correspondance. Elle ne permet pas d'extrapoler un CER aux copies françaises de mathématiques ou de physique. Les grilles irrégulières, les cellules mêlant prose et fractions, l'ordre au-delà de deux colonnes et les photos très déformées restent à évaluer. Les figures restent en image. Une conversion en SVG ou en TikZ est envisageable pour des contours simples, mais n'est pas activée. Les PDF suivent le moteur documentaire déjà configuré, tandis que le moteur ONNX prend en charge plusieurs pages photographiées dans l'ordre du dépôt.

## Relecture par deux modèles et lecture continue

**OnnxTR FormulaNet** complète Pix2Text MFR 1.5. Ce second modèle préentraîné possède un encodeur HGNetV2 et un format de recadrage différent. MFR lit d’abord chaque formule. FormulaNet relit les résultats incomplets, ceux dont le score est inférieur à 0,985 et les expressions structurées à score élevé. Le résultat de FormulaNet est retenu à partir de 0,95 s'il conserve la structure mathématique de la première lecture lorsqu'elle est complète. Une proposition proche de ce seuil peut être relue une fois avec une marge resserrée autour de l'encre. Les scores servent au choix technique et ne sont pas des probabilités de transcription exacte. [OnnxTR FormulaNet](https://github.com/felixdittrich92/OnnxTR/tree/main/onnxtr/models/formula)

La géométrie et la seconde lecture aident aussi à regrouper une limite et son indice si le recadrage commun est reconnu comme une limite. Les régions redondantes entièrement comprises dans une formule structurée sont retirées de la transcription. Pour le texte, PP-OCR et la relecture HTR française restent actifs.

Sur les mêmes huit recadrages manuscrits CROHME, MFR seul donne **5/8**, FormulaNet seul **6/8**, et la combinaison **8/8** après normalisation de la présentation LaTeX et des alias comme `\to` et `\rightarrow`. Les résultats font partie d'une comparaison et d'un réglage sur un petit ensemble local. Les performances sur un corpus indépendant de copies restent à mesurer.

Une autre page composée de trois tracés du même corpus a servi à vérifier le dépôt complet. Le moteur précédent produisait six régions d'équation, dont les morceaux séparés de la fraction et de la limite. Après regroupement et relecture, le worker produit trois formules qui correspondent toutes aux références de cette page. L'API a également validé la transcription et restitué l'original octet pour octet.

Pour activer le second modèle sur une autre installation, placer `model.onnx` et `config.json` de la [révision ONNX vérifiée](https://huggingface.co/Felix92/onnxtr-formulanet/tree/b1ef3bee0dc424480fe5afd833338c605ebec68d) dans `formulanet-onnx/` sous `DOCUMENT_CV_MODELS_DIR`. Le SHA-256 de `model.onnx` est `3d2c732e4de80a1375ada58e827de51b9ba7d387210471bb568808abe0c8c043`. L'option `python -I backend/document-processor/cv_scan.py --models <dossier> --prepare-formulanet` vérifie une inférence et active le modèle. Le dossier de poids précédent reste utilisable sans ce modèle.

Le mode **Ligne par ligne** regroupe les fragments d'une même ligne et lit chaque colonne dans l'ordre. **Mise en page** réaffiche les colonnes. **Suivre les lignes** affiche la ligne active et la navigation précédente ou suivante. En comparaison avec l'original, la ligne sélectionnée met en évidence la région correspondante sur la photo.

La seconde lecture couvre aussi les fractions, racines, opérateurs structurés, puissances et indices dont la première lecture a un score élevé. La comparaison ignore certains écarts de présentation et conserve les écarts de chiffres, de signes et de bornes. En cas de désaccord entre deux lectures suffisamment plausibles, la proposition est signalée sous le seuil de relecture. Dans un brouillon de pochette, une formule ainsi signalée affiche « Formule à vérifier » et, lorsque le bloc est séparé et cadré, le recadrage original. L’éditeur conserve la proposition pour la comparaison. La validation d’une version contenant des zones signalées ou des avertissements du moteur exige une confirmation explicite de relecture.

## Modèle Paddle préentraîné

PP-FormulaNet+ peut relire un recadrage lorsque Pix2Text MFR et OnnxTR FormulaNet donnent deux résultats différents. Si le troisième modèle rejoint l’une des deux lectures, la formule correspondante reste lisible dans le brouillon. Un désaccord persistant conserve le recadrage et le signal de relecture. Les écarts de présentation comme les accolades autour d’un seul indice et les alias de fonctions usuelles sont normalisés avant la comparaison. Les images restent dans le processus local d’inférence. [Documentation du modèle PaddleOCR](https://www.paddleocr.ai/latest/en/version3.x/module_usage/formula_recognition.html)

Pour installer la variante CPU légère dans le même environnement Python que le worker, installer `backend/document-processor/requirements-paddle-formula.txt`, puis placer `config.json`, `inference.json` et `inference.pdiparams` sous `DOCUMENT_CV_MODELS_DIR/plus-s`. La révision testée est `3d46f557e3a1752f4bf81202395af3b5ecfadfd2`. Le SHA-256 du fichier de poids est `e464f94412feaa98f8791eacc84684f887b3569e30e80c52b8112e9cf7d4069b`. Les poids restent hors du dépôt. [Poids officiels PP-FormulaNet_plus-S](https://huggingface.co/PaddlePaddle/PP-FormulaNet_plus-S/tree/3d46f557e3a1752f4bf81202395af3b5ecfadfd2)

```powershell
python -m pip install -r backend/document-processor/requirements-paddle-formula.txt
python -I backend/document-processor/cv_scan.py --models <dossier-des-poids> --prepare-paddle-formula plus-s
```

La commande d’inférence crée `model.ready` après avoir lu la formule de contrôle. Dans une pochette, **Relancer la numérisation** réutilise la photo d’un brouillon automatique et conserve l’ancienne version.

Sur douze recadrages du jeu de test manuscrit (lignes 35 à 46), le moteur combiné est passé de 11 à 12 formules exactes après normalisation, et de 1 zone signalée à 0. Paddle seul en a reconnu 10. Sur les huit recadrages CROHME de référence, le résultat combiné reste à huit correspondances exactes et quatre zones signalées. L’évaluation porte sur ces deux petits échantillons. [Jeu de test manuscrit](https://huggingface.co/datasets/linxy/LaTeX_OCR/viewer/human_handwrite/test)

Le worker local avec Paddle activé a également traité la page manuscrite de référence `page-multi-model`. Les trois formules correspondent aux annotations, dont deux restent signalées après comparaison. Le traitement complet de cette page a pris 47 secondes sur le poste de test.

## Photos de copies et ancien parcours de transcription

La détection utilise aussi les lignes d’encre continues pour regrouper les fragments d’une formule. Elle ignore les bordures de prise de vue, traite les règles verticales comme des séparations locales et conserve les fractions dont le numérateur et le dénominateur apparaissent dans deux bandes d’encre. Les introductions courtes restent du texte quand une séparation visible permet de recadrer la formule. Si le premier lecteur renvoie du LaTeX incomplet, une proposition complète d’un autre lecteur peut prendre sa place. Les propositions signalées restent visibles dans le brouillon et la comparaison permet de revenir aux recadrages.

L’action « Transcrire la photo » des anciennes pochettes appelle le même moteur local que le dépôt de scan. La route exige une session étudiante et transmet une copie temporaire de l’image au processus local. La copie enregistrée passe toujours par le parcours de sauvegarde existant.

Sur les trois pages de référence, le moteur a transcrit exactement huit formules sur huit, contre sept sur huit avant cette modification, en comptant les variantes de présentation comme équivalentes. Le parcours historique a aussi renvoyé du LaTeX lors d’un test authentifié sur une image de test locale. La copie manuscrite qui a révélé le défaut de recadrage comporte encore six formules signalées après relance.
