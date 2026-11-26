# Livre technique CNC Platform

Le livre décrit l’arbre de travail observé le 21 novembre 2026. Les chapitres sont rédigés en français. Les tableaux générés couvrent les routes déclarées, les 41 modèles Prisma du backend Express et les migrations. La fondation NestJS dispose de chapitres séparés.

## Construire

Depuis ce dossier, avec Python 3.10+ et une distribution TeX équipée de XeLaTeX, Latin Modern, TikZ et des packages de `preamble.tex` :

```sh
python build_inventory.py
latexmk -xelatex -interaction=nonstopmode -halt-on-error main.tex
```

Sur MiKTeX, si Perl n’est pas disponible, exécuter trois fois :

```sh
xelatex -no-shell-escape -interaction=nonstopmode -halt-on-error -output-directory=output -jobname=CNC_Platform_Technical_Documentation main.tex
```

Les extraits copiés, inventaires et fichiers TikZ sont versionnables avec le livre. Le générateur n’utilise aucun fichier `.env` réel. Il ne contacte ni serveur ni base.

Voir [PROJECT_DOCUMENTATION_STATUS.md](PROJECT_DOCUMENTATION_STATUS.md) pour les zones inspectées et les validations effectuées.
