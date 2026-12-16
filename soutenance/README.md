# Soutenance Nexora CPGE

| Document | Source LaTeX | PDF |
| --- | --- | --- |
| Diaporama | [presentation.tex](presentation.tex) | [Ouvrir le diaporama](output/pdf/presentation.pdf) |
| Rapport technique | [rapport.tex](rapport.tex) | [Ouvrir le rapport](output/pdf/rapport.pdf) |

Le diaporama suit le parcours étudiant, le back-office, puis l’architecture.
Le rapport contient quatre diagrammes UML, les extraits TypeScript référencés,
un guide pour un oral de dix minutes et le dictionnaire des 35 tables Prisma.
Les captures proviennent de la branche de soutenance exécutée avec des données fictives.

La présentation reprend la navigation par section et la barre de progression
de thèmes Beamer minimalistes. Elle se compile avec Beamer et TikZ.
[Metropolis](https://ctan.org/pkg/beamertheme-metropolis) · [Focus](https://ctan.org/pkg/beamertheme-focus).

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

## Essayer les accès administrateur

Démarrer Nexora avec une base de démonstration. Depuis la racine du dépôt,
indiquer l’origine du frontend et deux comptes de test. Remplacer les valeurs
entre chevrons par les mots de passe locaux. Le script vérifie les accès aux
listes et ferme les sessions.

```powershell
$env:NEXORA_ORIGIN = 'http://localhost:3000'
$env:NEXORA_ADMIN_EMAIL = 'admin.demo@example.test'
$env:NEXORA_ADMIN_PASSWORD = '<mot-de-passe-admin>'
$env:NEXORA_STUDENT_EMAIL = 'amina.demo@example.test'
$env:NEXORA_STUDENT_PASSWORD = '<mot-de-passe-etudiant>'
node soutenance/code/verifier-admin.mjs
```

## Actualiser le dictionnaire

Depuis la racine du dépôt sur la branche de soutenance, exécuter
`node soutenance/code/generer-dictionnaire.mjs` puis recompiler le rapport.
