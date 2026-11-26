# Du recadrage au document éditable

Le moteur produit des blocs typés avec identifiant stable au sein d'une version, page source, boîte normalisée et emplacement dans les sections, lignes et colonnes. L'ordre du tableau correspond à l'ordre de lecture. Une boîte et la page de référence adressent le recadrage. Un score est exposé quand un lecteur le fournit. Une formule illisible est une région à corriger. Une figure est conservée comme image source avec sa légende éventuelle.

Les questions portent leur numéro d'origine. Une question, ses lignes regroupées et les figures proches forment une structure lisible. Les relations académiques de niveau document restent attachées aux dossiers, cours, TD et concours. Sur deux colonnes, les blocs d'une bande sont lus colonne gauche puis colonne droite. Les titres traversant la page séparent les bandes lorsqu'ils sont détectés. Les calculs alignés peuvent être transcrits en environnement `aligned`. Le montage automatique de toutes les chaînes de calcul manuscrites reste à évaluer.

Le brouillon est comparé à la page. Le lecteur KaTeX met les zones incertaines en évidence et conserve une proposition éditable. La correction écrit une nouvelle version. La validation vérifie la syntaxe et les commandes de chaque équation avant la publication. Voir [workflow](WORKFLOWS.md) et [format des données](DATA_MODEL.md).

Le LaTeX est reconstruit avec des sections, des équations, des tableaux, des colonnes et des fichiers de figures. Le ZIP contient `main.tex` et une notice de compilation. Le HTML autonome inclut MathML et les images nécessaires à la lecture. XeLaTeX compile le même document localement dans un conteneur sans réseau et avec des limites de ressources. [Compilation et exports](EXPORT_AND_COMPILATION.md)
