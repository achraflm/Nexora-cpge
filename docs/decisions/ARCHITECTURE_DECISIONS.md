# Décisions d’architecture

## ADR 001 — Conserver le backend Express actif

**Contexte et problème**. Express dessert déjà les parcours Next. Le workspace NestJS coexiste avec d’autres ports, bases et contrats. Une migration globale risquerait de perdre des fonctionnalités et de perturber les données.

**Options**. Basculer toutes les routes vers NestJS, fusionner les backends ou faire évoluer le backend actif et traiter chaque éventuelle migration comme un chantier autonome.

**Décision et justification**. Conserver la gateway, les six services et leurs schémas. Les frontières existantes sont utiles pour maintenir la propriété des règles et des données. Préserver la fondation NestJS séparée.

**Conséquences**. Les documents indiquent la pile réellement appelée. Toute bascule ultérieure requiert parité, tests de contrat, migration des données et retour arrière par domaine.

## ADR 002 — Isoler les règles vérifiables dans chaque service

**Contexte et problème**. Le dashboard mélangeait lecture Prisma et calcul. Le dépôt de copie réunissait démarrage, HTTP, validation et persistance.

**Options**. Ajouter une hiérarchie générique de repositories et wrappers ou extraire les limites où elles ont une responsabilité observable.

**Décision et justification**. Séparer le calcul du dashboard de la requête, organiser dépôt, lecture et photo dans un service distinct, et partager la lecture bornée des requêtes Next. Ces limites se testent avec des données synthétiques.

**Conséquences**. Les routes et les formes de réponse existantes servent de contrats. La validation et les règles métier restent côté serveur. Les adaptations d’erreurs de flux et d’encodage sont documentées.

## ADR 003 — Extraire les données académiques communes

**Contexte et problème**. Des fichiers de présentation pure et de contenu catalogue de `frontend/lib` étaient importés par le backend, ses seeds et ses scripts.

**Options**. Dupliquer les fichiers, publier un package versionné, ou utiliser une source commune sans runtime ni dépendance.

**Décision et justification**. Déplacer programme, parser LaTeX et échantillon dans `shared/academic`. Les fichiers restent lisibles directement par Node, Next et Python. Aucun package externe ni protocole supplémentaire n’est requis.

**Conséquences**. Le build Next élargit sa racine Turbopack au dépôt. Les builds et scripts qui utilisent le catalogue doivent inclure `shared/`.

## ADR 004 — Préparer une migration sans toucher aux données lors de cet audit

**Contexte et problème**. `db push` et plusieurs scripts SQL composent actuellement deux chemins d’évolution. Une baseline mal calculée peut perdre des contraintes ou modifier une base existante.

**Options**. Remplacer immédiatement `db push`, garder les opérations actuelles, ou baseliner d’abord une base isolée.

**Décision et justification**. Documenter les contraintes et comparer la future baseline aux deux parcours de provisionnement sur une base jetable. La disponibilité de cette base conditionne la validation de la bascule.

**Conséquences**. Les schémas et scripts restent compatibles avec les installations actuelles. Le suivi des migrations est une dette de livraison explicite.

La [baseline PostgreSQL](../database/DATABASE_BASELINE.md) met en œuvre cette décision. Elle a été rejouée sur une base jetable et comparée au catalogue de la base locale. Les installations existantes disposent d’une procédure d’adoption distincte.
