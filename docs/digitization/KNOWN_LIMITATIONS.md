# Limites mesurées et suite des essais

- Les pages d'évaluation sont composées à partir de vrais tracés et d'une ligne de manuscrit français. Les erreurs sur les copies de l'application restent plus importantes, notamment quand lettres grecques et latines se ressemblent, qu'un indice est petit ou que plusieurs lignes se touchent.
- Les scores de décision de modèles différents ne sont pas calibrés. Une formule peut être valide en LaTeX et contenir une erreur de lecture. Le lecteur conserve la comparaison et les corrections par version.
- La détection de mise en page est partiellement heuristique. Les rotations sans métadonnée fiables, ombres sévères, pages courbées, paragraphes avec mathématiques denses et tableaux sans bordure nécessitent des essais supplémentaires.
- Les tableaux quadrillés peuvent être structurés en cellules. Les figures sont recadrées et exportées avec leur légende quand elle est reconnue. Les graphes scientifiques difficiles et les parties masquées nécessitent une correction manuelle.
- La vectorisation des formes simples peut être évaluée avec composantes connexes, HoughLines/HoughCircles et simplification de contours. Une reconstruction SVG ou TikZ nécessite des seuils, une vérification visuelle et une comparaison du tracé au recadrage source. Les figures de production sont préservées sous forme d'images. [Transformées de Hough dans OpenCV](https://docs.opencv.org/4.x/d9/db0/tutorial_hough_lines.html)
- Les associations entre figures et questions sont déduites de la proximité et de l'ordre. Le rapprochement sémantique énoncé-réponse sur plusieurs pages n'est pas validé.
- Le chemin CPU et le détecteur DirectML ont été testés. La consommation de VRAM, le chemin CUDA, la vectorisation et le transfert vers un corpus français CPGE restent à mesurer.
