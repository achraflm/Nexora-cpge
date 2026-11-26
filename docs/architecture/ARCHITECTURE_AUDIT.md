# Audit d’architecture Nexora

Le périmètre opérationnel associe Next.js, une gateway Express et six services propriétaires de schémas Prisma. Le cahier des charges décrit aussi des parcours dont les routes répondent actuellement 501. La fondation NestJS est un espace de travail distinct, avec ses propres ports et bases. Les annales PDF, les sources LaTeX et les ressources éditoriales font partie du produit.

| Priorité | Constat | Décision |
| --- | --- | --- |
| Haute | Le dépôt de copies mélange transport HTTP, contrôle multipart, règles de contenu et persistance dans le point de démarrage. | Extraire le routeur, la validation et les opérations de copie dans le service existant. Vérifier format, limites, isolation et compatibilité des réponses. |
| Haute | Les proxys Next du cours et du dashboard répètent les contrôles d’origine et la lecture des flux. Les erreurs de lecture peuvent échapper au gestionnaire. | Partager ces contrôles avec le dépôt de copies, conserver les plafonds propres à chaque route et vérifier les refus à la frontière. |
| Haute | Le catalogue Express et ses scripts importent le programme, l’analyse LaTeX et un échantillon depuis `frontend/lib`. | Déplacer ces trois fichiers purs sous `shared/academic`. Adapter les importateurs, les seeds et la racine de résolution Turbopack. |
| Haute | Prisma utilise `db push` et des scripts SQL séparés pour certaines contraintes. Un déploiement neuf et une mise à niveau peuvent diverger. | Préparer ultérieurement une baseline sur une base jetable, comparer les contraintes avant de basculer les déploiements. |
| Haute | Les compteurs d’activité reçoivent des signaux navigateur. Les validations d’exercices et l’enregistrement d’une copie ne font pas partie de la même transaction que l’analytics. | Documenter leur provenance. Planifier des événements métier authentifiés et idempotents pour les compteurs qui exigent une preuve. |
| Moyenne | Le calcul du dashboard est couplé aux lectures Prisma. | Isoler le calcul des agrégats, du streak affiché et des documents récents. Ajouter des tests déterministes. |
| Moyenne | Des routeurs catalogue et contact concentrent les requêtes et les décisions métier. Le frontend comporte plusieurs composants dépassant 1 000 lignes, des catalogues statiques et des fiches locales. | Extraire progressivement par parcours, avec des tests de contrat et des composants stables comme point de départ. |
| Moyenne | Les limites gateway sont en mémoire. Le proxy Next concentre les requêtes et l’authentification synchronise l’état du compte à chaque requête protégée. | Mesurer les limites et la disponibilité avant d’adapter la politique aux déploiements multi-instance. |
| Moyenne | Les clients générés, plusieurs chemins de contenu et les scripts de conversion imposent des contrats de répertoire. | Conserver les racines actuelles. Isoler les nouveaux modules sous leur domaine existant et documenter les dépendances de démarrage. |

## Organisation cible

Conserver `frontend/app` pour les pages et les adaptateurs HTTP Next. Les fonctions serveur partagées vivent sous `frontend/lib`. Les nouvelles fonctionnalités UI peuvent obtenir un dossier par parcours à mesure que leurs limites deviennent stables. Dans chaque service Express, le démarrage assemble les routeurs, les cas d’usage orchestrent les opérations et les règles pures s’exécutent indépendamment de Prisma. Chaque service reste propriétaire de `prisma/` et de son connecteur `db.ts`. La documentation transverse se trouve sous `docs/`.

## Ordre de travail

1. Établir la baseline des tests, types et builds et vérifier les dépendances locales.
2. Tester puis isoler le calcul du dashboard. Conserver les partitions temporelles, l’ordre des résultats et les compteurs.
3. Tester les formats de copie et isoler le routeur et le cas d’usage. Conserver la clé composite, la mise à jour partielle de la photo et les codes HTTP.
4. Tester puis partager la validation d’origine et du flux côté Next. Garder les routes publiques, les limites et les messages de domaine.
5. Vérifier les contrats puis documenter les parcours réellement disponibles. Reporter la migration des bases, des stacks et des grands écrans dans [l’état du projet](../PROJECT_STATUS.md).
