# État de la documentation technique

Audit du 21 novembre 2026. Le livre décrit l’arbre de travail autour du commit `73f9f41`, y compris les fichiers qui n’étaient pas encore commités. Le PDF et ses sources sont dans ce dossier.

| Zone inspectée | Preuves et couverture | À approfondir |
| --- | --- | --- |
| Racine, plans d’architecture, instructions et rapports existants | README racine et Nest, consignes Next et rapports dans `docs/` et `documentation/`. Le livre utilise les points d’entrée et les handlers pour arbitrer les écarts entre rapports et code. | L’historique des motivations de choix techniques et les décisions de déploiement réelles nécessitent les échanges d’équipe. |
| Next.js | Arbre App Router, routes BFF, session, accès admin, parcours Cours/TD, annales, problèmes classiques, documents, pochettes et contact. Les contrats clés sont suivis du composant au Gateway. | L’accessibilité de chaque écran et les interactions secondaires des anciens composants UI n’ont pas fait l’objet d’une campagne navigateur. |
| Gateway et paquet commun | Bootstrap, table de routage, vérification JWT et session, limites Redis, santé, erreurs, garde interne, schémas d’événements. | Mesurer latence, disponibilité Redis et quotas avec la topologie et les proxies réels. |
| Six services Express | Chapitres individuels Auth, Catalogue, Examen, Analytics, Contact et QCM. Lecture des routes, validations, services, clients Prisma et tests clés. Index de 115 routes métier ou internes, incluant les stubs. | Le livre détaille les contrats centraux mais ne tient pas lieu de spécification OpenAPI exhaustive des champs et erreurs de chaque route. |
| Worker et traitement | Boucle, baux, validation d’originaux et blocs, revue, exports, CLI et moteur CV, images Docker, évaluations existantes. Le worker est documenté comme septième processus de domaine, avec le schéma d’Examen. | Benchmarks sur les poids et le matériel de production, cas OCR réels et tests de reprise sur plusieurs workers. |
| Fondation NestJS | Gateway Nest et ses six services ont chacun un chapitre. Bootstrap, route de santé, Compose, bases et rôles, schémas vides et enveloppe prévue ont été vérifiés dans les sources. | Exécution des conteneurs et futurs parcours métier, y compris persistence et messaging lors de leur branchement. |
| PostgreSQL | Six schémas Express, 41 modèles et 30 enums, neuf migrations Prisma, SQL historique, inventaire et seeds. Le PDF explique le CHECK catalogue, les backfills, la concurrence et la comparaison de baseline. | La documentation ne reconnecte aucune base. Les résultats d’exécution passés restent attribués au guide de baseline. Vérifier un clone isolé avant tout changement réel. |
| Contenus et outils | Curriculum partagé, format éditorial, imports de cours et annales, migrations/demo seed, benchmark et scripts d’inspection recensés. | L’exactitude pédagogique de chaque exercice, les licences de chaque PDF et l’exhaustivité des jeux de données OCR sont des audits distincts. Les archives et fichiers générés ont été identifiés comme artefacts. |
| Infrastructure et configuration | Les deux Compose, Dockerfiles, points d’entrée de dev et variables d’environnement d’exemple ont été inspectés. Les informations d’environnement sont données par nom de variable. | Les secrets et configurations privées ne font pas partie du périmètre. Valider une installation de production sur sa cible effective. |

## Validation du livrable

- 28 chapitres, 3 annexes et 16 figures TikZ numérotées.
- Les 22 extraits sont référencés avec leur chemin, leurs lignes et leur SHA-256. La comparaison en UTF-8 avec les lignes du dépôt a été effectuée.
- La compilation XeLaTeX utilise le mode sans shell escape. Le PDF est contrôlé via le journal final, la table des matières, les signets, le texte extrait et les rendus PNG.
- Une recherche de marqueurs de secrets et de chaînes de connexion avec mot de passe a été effectuée dans le texte extrait. Aucun fichier d’environnement réel n’a été lu par le générateur.
- Tests exécutés : 67 réussis côté backend, 3 côté frontend et 8 pour le processeur Node. Deux cas Redis ont été ignorés faute d’URL Redis de test explicite. Les intégrations qui écrivent en base et les campagnes OCR matérielles restent hors du contrôle de ce livre.
- Les changements livrés sont limités à `docs/technical-book/`.
