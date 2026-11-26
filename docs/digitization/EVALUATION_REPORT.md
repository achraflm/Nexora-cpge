# Évaluation locale de la reconnaissance et de la reconstruction

> Les comparatifs des anciens moteurs documentent une version historique. Voir aussi le [déploiement CPU](DEPLOYMENT_GUIDE.md).

## Vérification de la chaîne CPU actuelle

Un scan imprimé de démonstration a été importé via l’API authentifiée, en JPEG puis en PDF image. Le worker RapidOCR ONNX Runtime et RapidLaTeXOCR a extrait `2+3=5` dans les deux cas. Le test JPEG a également vérifié la présence du fichier original. Sur ce poste, l’essai direct a pris environ 12 secondes et atteint 408 Mio de RSS. La lecture de la ligne française a fait une erreur sur une cédille. L’export PDF de la fiche a également répondu avec un PDF valide.

Le recadrage manuscrit CROHME `27_em_120`, annoté `\sqrt{15}`, reste illisible pour le moteur léger. L’API de prévisualisation l’a correctement signalé. Ces deux exemples servent de vérification fonctionnelle et ne constituent pas une estimation de précision générale.

## Protocole

Le manifeste `backend/document-processor/test/regional-reference.json` annote trois pages composées, dont huit expressions manuscrites CROHME, une ligne française RIMES, un tableau et une figure. L'alignement associe une seule prédiction à chaque région sur la base d'une IoU d'au moins 0,50, sans consulter le texte reconnu. Les boîtes sont projetées vers l'image d'origine après redressement. L'ordre compare toutes les paires de régions associées. La classification est calculée sur ces associations, et la précision/rappel géométrique tient uniquement compte de la localisation. Le moteur de validation utilise la même politique KaTeX que les exports. Les images d'évaluation ne sont pas accompagnées de droits de redistribution dans ce dépôt. [Sources et annotations](DATASET_STRATEGY.md)

Les trois variantes ont été exécutées avec les mêmes poids de texte et le même manifeste. Le lecteur seul utilise MFR. L'ensemble relit avec OnnxTR FormulaNet et PP-FormulaNet+ S lorsque nécessaire. La dernière variante réduit le côté long à 1 024 pixels et désactive simultanément le redressement et la correction d'éclairage. Elle mesure la configuration combinée. Le traitement CPU a été chronométré de la création du processus à la lecture de sa sortie. Le pic RSS est celui du processus d'inférence, hors PostgreSQL et conteneur.

| Mesure sur les trois pages | MFR seul, standard | Ensemble, standard | Ensemble, brut à 1 024 px |
| --- | ---: | ---: | ---: |
| Formules exactes après normalisation | 5/8 | 8/8 | 8/8 |
| Formules exactes à la chaîne près | 0/8 | 0/8 | 0/8 |
| Taux d'erreurs de jetons mathématiques | 9,3 % | 0 % | 0 % |
| Formules produites rendues par le validateur | 8/9 | 8/8 | 8/9 |
| Localisation des régions, précision / rappel | 17/18 · 17/17 | 17/17 · 17/17 | 17/17 · 17/17 |
| Classification des régions localisées | 17/17 | 17/17 | 16/17 |
| Ordre des paires associées | 100 % | 100 % | 100 % |
| IoU du recadrage de la figure | 0,954 | 0,954 | 0,929 |
| Erreurs de caractères sur la ligne RIMES | 5/40 | 5/40 | 40/40 |
| Erreurs de mots sur la ligne RIMES | 3/9 | 3/9 | 9/9 |
| Régions de référence à corriger | 5/17 | 2/17 | 2/17 |
| Pages correspondant à toutes leurs références | 1/3 | 2/3 | 2/3 |
| Régions signalées par le moteur | 1 | 4 | 4 |
| Temps médian par page | 14,9 s | 21,9 s | 23,3 s |
| Pic RSS | 0,62 Gio | 1,61 Gio | 1,59 Gio |

L'exactitude brute conserve les espaces et la syntaxe de présentation. La forme normalisée conserve les différences de chiffres, de signes, de symboles, d'indices et de bornes. Le taux de correction par référence est une comparaison automatique au manifeste. Les signaux de relecture peuvent rester actifs même quand une formule correspond à sa référence. L'ensemble standard a conservé les neuf cellules du tableau. Sept correspondent exactement au manifeste. Les deux écarts portent sur la casse.

Un environnement séparé sous ONNX Runtime DirectML 1.23.0 a exécuté le détecteur Pix2Text MFD avec DirectML et les décodeurs sur CPU. Il a retrouvé et rendu les huit formules. La médiane observée était de 21,5 s par page, pour un pic RSS de 1,92 Gio. Les versions de runtime diffèrent et les mesures sont prises sur le poste de développement. La mémoire GPU n'a pas été échantillonnée. Le moteur actif garde le réglage CPU par défaut.

## Reproduire

```powershell
$reference = 'backend/document-processor/test/regional-reference.json'
$images = '.nexora-vision/recognition-test'
$models = '.nexora-vision/cv-models'
python backend/document-processor/benchmark_regions.py $reference --images $images --models $models --formula-models primary --predictions primary.json
python backend/document-processor/benchmark_regions.py $reference --images $images --models $models --predictions ensemble.json
python backend/document-processor/benchmark_regions.py $reference --images $images --models $models --preprocess raw --max-side 1024 --predictions raw-1024.json
```

Le mode `--score-only` recalcule les métriques à partir d'un rapport de prédictions existant. Les résultats ligne par ligne restent locaux. Voir aussi les [essais précédents sur les recadrages externes](RECOGNITION_QUALITY.md).

## Vérification du produit

Le test sur PostgreSQL et Docker a traité par le worker un PDF officiel imprimé, une page avec des expressions manuscrites, deux colonnes, un tableau et une figure, et un PDF image manuscrit. Il a vérifié la conservation exacte des fichiers, la séparation des utilisateurs, la correction versionnée et le stockage dans le dossier. HTML, ZIP LaTeX et PDF isolé ont été produits pour les deux parcours manuscrits. Le conteneur XeLaTeX a été corrigé pour compiler les légendes commençant par une lettre. Les tests du backend, du lecteur, du processeur et du corpus couvrent les autres régressions du parcours.

Les huit formules et la seule ligne française servent à détecter des régressions. Une mesure indépendante sur des copies scientifiques françaises entières, avec plusieurs styles, de vrais tableaux et des figures techniques, reste nécessaire pour estimer la précision en usage.

## Contrôle des recadrages et de l’export de fiche

Sur l’image CROHME `27_em_120`, l’API image classait le recadrage serré comme deux fragments de texte. Le repli sur l’image entière produit désormais `\sqrt{15}`, correspondant à l’annotation, quand MFR et FormulaNet donnent la même lecture avec un score suffisant. Deux petits contrôles de texte imprimé sont restés classés comme texte. Les trois expressions de la page composée `page-crohme-1` ont été reconnues. La copie destinée à Vision mesurait 1 200 pixels sur son grand côté pour le recadrage et 1 500 pixels pour la page composée. Ce contrôle porte sur les lecteurs existants, le prétraitement et le raccordement au validateur. Les tests de transport Ollama utilisent un service simulé.

Le test authentifié de l’export de fiche a compilé une note, un PDF importé, une seconde note et un document numérisé. Le texte extrait des trois pages du PDF a confirmé l’ordre des quatre blocs.

## Choix entre lectures mathématiques contradictoires

Quand Pix2Text MFR et OnnxTR FormulaNet produisent des lectures proches, le moteur compare leurs écarts avec les symboles voisins. PP-FormulaNet+ peut départager les propositions si sa lecture contient un contexte unique pour chaque écart et soutient systématiquement la même proposition. Le moteur conserve le signal de relecture en cas de désaccord sur la formule complète. Dans l'éditeur, l'utilisateur peut sélectionner jusqu'à deux autres propositions LaTeX rendues à côté du recadrage. La sélection est enregistrée comme une correction et le brouillon automatique reste dans l'historique.

| Lot annoté | Avant | Après | Formules signalées après mise à jour |
| --- | ---: | ---: | ---: |
| 43 recadrages manuscrits, lignes 15–34 et 47–69 de `human_handwrite/test` | 41/43 | 42/43 | 4 |
| 12 recadrages manuscrits, lignes 35–46 | 12/12 | 12/12 | 0 |
| Trois pages de référence locales | 8/8 | 8/8 | 4 |

Sur les 43 recadrages, le changement a corrigé une lecture de `-10` en `-\infty`. L'autre erreur est restée signalée. Le banc utilise les mêmes poids et compare les résultats après normalisation du LaTeX. Un test PostgreSQL a ensuite vérifié le stockage des variantes et d'une correction dans deux versions distinctes, avec conservation de l'image. [Jeu de test LaTeX OCR](https://huggingface.co/datasets/linxy/LaTeX_OCR)
