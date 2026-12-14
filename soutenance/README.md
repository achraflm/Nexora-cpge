# Soutenance Nexora CPGE

| Document | Source LaTeX | PDF |
| --- | --- | --- |
| Diaporama | [presentation.tex](presentation.tex) | [Ouvrir le diaporama](output/pdf/presentation.pdf) |
| Rapport technique | [rapport.tex](rapport.tex) | [Ouvrir le rapport](output/pdf/rapport.pdf) |

Le diaporama suit un parcours étudiant et présente le back-office. Le rapport
explique les choix techniques et contient des extraits du dépôt avec leur
fichier et leurs numéros de ligne. Les captures viennent de la version de
soutenance exécutée localement avec des comptes et des données fictifs.

## Compiler

Depuis ce dossier, avec une distribution TeX incluant Beamer, TikZ, Babel
(français), Latin Modern et Listings :

```sh
latexmk -pdf -interaction=nonstopmode -halt-on-error -outdir=output/pdf presentation.tex rapport.tex
```

Si `latexmk` n’est pas disponible, exécuter chaque commande deux fois pour
mettre à jour la pagination et le sommaire.

```sh
mkdir -p output/pdf
pdflatex -interaction=nonstopmode -halt-on-error -output-directory=output/pdf presentation.tex
pdflatex -interaction=nonstopmode -halt-on-error -output-directory=output/pdf rapport.tex
```

Les images sont dans [captures/](captures/) et les extraits TypeScript dans
[extraits/](extraits/).
