# Rapport d'audit Nexora CPGE

Audit du 19 novembre 2026. Le périmètre examiné couvre le frontend Next, la gateway et les six services Express, les schémas Prisma, les scripts de contenu, l'infrastructure locale et la fondation NestJS. La couverture fonctionnelle détaillée figure dans [l'état du projet](PROJECT_STATUS.md).

## Architecture initiale et constats

Le frontend utilise des routes serveur Next pour dialoguer avec une gateway Express. Chaque service Express possède son domaine et son schéma Prisma. Une partie du produit dépend aussi de fichiers publics, du stockage privé local, de scripts d'import et d'une configuration Docker pour les conversions. La fondation NestJS est déployable à part et ses contrats doivent être validés parcours par parcours avant toute bascule.

| Priorité | Problème constaté | État après l'audit |
| --- | --- | --- |
| Haute | Le point d'entrée du service d'examens mélangeait démarrage, contrôle multipart, validation et accès Prisma. | Routage, validation du dépôt et accès aux copies répartis dans trois modules. |
| Haute | Les routes Next d'étude lisaient les corps de plusieurs façons. Une lecture interrompue pouvait produire une erreur de serveur. | Lecture bornée partagée, réponses d'erreur par parcours et test du nombre réel d'octets. |
| Haute | Le catalogue Express, ses seeds et les scripts d'import dépendaient d'artefacts situés dans le frontend. | Modules académiques déplacés dans une racine commune aux deux applications. |
| Haute | Les contraintes sont réparties entre les modèles Prisma et des scripts SQL complémentaires. | Propriété des données et contraintes documentées. Baseline de migrations et comparaison sur PostgreSQL à réaliser. |
| Haute | Certains compteurs sont issus d'événements du navigateur, indépendants des écritures métier correspondantes. | Provenance et déduplication documentées. Événements serveur et rapprochement à concevoir. |
| Moyenne | Le calcul du dashboard et ses requêtes étaient réunis dans la même fonction. | Agrégation testable avec des entrées déterministes. |
| Moyenne | Le catalogue, le contact et plusieurs écrans concentrent encore des comportements hétérogènes. | Frontières et points d'entrée identifiés pour la prochaine extraction. |

Le [plan de refactorisation](architecture/ARCHITECTURE_AUDIT.md) décrit l'ordre des changements et l'organisation retenue.

## Changements et compatibilité

| Zone | Fichiers et effet |
| --- | --- |
| Données académiques | `catalog-sample.json`, `chapter-latex.ts` et `cpge-programme.ts` déplacés de `frontend/lib` vers `shared/academic`. Les consommateurs Next et Express, le seed, l'import Python et les références documentaires utilisent les nouveaux chemins. Turbopack résout les imports à partir de la racine du dépôt. |
| Copies | `study-work.routes.ts` gère HTTP et session, `study-work-input.ts` valide les dépôts et `study-work.service.ts` exécute les opérations Prisma. Les URLs, la clé utilisateur/type/ressource et la mise à jour partielle de la photo restent celles du contrat. |
| Dashboard | `dashboard.ts` garde la lecture transactionnelle. `dashboard-summary.ts` calcule le récapitulatif, la série affichée et les libellés des matières. |
| Frontend et gateway | `api-request.ts` applique l'origine, le type MIME et les plafonds sur les flux d'étude. `study-api-proxy.ts` centralise les appels JSON pour les chapitres, les tentatives et l'activité. Le transport des photos et l'export LaTeX restent dans la route des copies. |
| Données | Les six schémas Prisma et les scripts SQL ont été examinés. Les changements du lot concernent le code et la documentation. Aucune commande de migration, de seed ou de modification de données n'a été appliquée. |

## Contrôles de sécurité

Le code utilise bcrypt pour les mots de passe, des jetons d'accès HS256 contrôlés par la gateway et des jetons de renouvellement hachés. La gateway contrôle la version de session auprès d'Identity. Le cookie de session Next est HttpOnly et devient Secure en production. Les services vérifient le secret interne et appliquent les autorisations par route. Les relations Prisma et les opérations paramétrées ont été examinées sur les parcours refactorisés.

Les écrans d'étude disposent d'un contrôle MIME plus précis et d'un plafond calculé sur le flux reçu. Un upload compressé non pris en charge répond 415. L'application applique le contrôle d'appartenance des copies à partir de l'identité authentifiée. Les tests HTTP vérifient les refus avant persistance. Le scénario de lecture croisée entre deux utilisateurs exige une instance PostgreSQL de test. Les limites de la gateway sont calculées par IP et par processus. Les contrôles de déploiement, de rotation des secrets et de disponibilité restent à valider en environnement cible.

## Vérifications exécutées

| Vérification | Résultat |
| --- | --- |
| `npm test` dans `backend/` | 35 tests réussis. Couverture de la validation d'inscription et de dépôt, des limites HTTP, du streak, du dashboard, des règles de publication, des fichiers et du moteur adaptatif. |
| `npm test` dans `frontend/` | 3 tests réussis. Contrôle d'origine, type MIME et plafonds sur le flux réel. |
| TypeScript | `npm run typecheck` réussi dans `backend/`, `frontend/` et `microservices/`. |
| Prisma | Génération des six clients Express et validation des six schémas réussies. |
| HTTP Express | Le routeur réel des copies est testé sur un canal local. Le test vérifie le refus d'accès direct, l'absence de session, le rôle et les dépôts invalides ou compressés. |
| HTTP gateway | Le processus a démarré. Sur un canal local de vérification, les chemins protégés sans jeton et un JWT invalide répondent 401. La santé renvoie 200 avec six états détaillés. Les sondes TCP des services sont indisponibles dans cet environnement. |
| HTTP Next.js | 11 requêtes réussies sur le serveur compilé, via un canal local. Le contrôle couvre le rendu de la page de connexion, les routes protégées, les origines refusées, les formats, les identifiants et les limites de taille. Les réponses des routes d'étude portent `Cache-Control: private, no-store`. |
| Imports | Analyse des imports et réexports statiques internes de 201 modules. Aucun cycle détecté dans ce périmètre. |
| Lint | Aucun script ni configuration de linter disponible dans les trois workspaces examinés. |
| Build NestJS | `npm run build` réussi dans `microservices/`. La pile Express exécute directement ses sources TypeScript via `tsx`. |
| Build Next.js | Le build de production Webpack réussit avec un dossier de sortie isolé et des paramètres temporaires limitant la concurrence. La configuration du dépôt a été restaurée après le contrôle. Le build standard Turbopack échoue pendant la création d'un processus PostCSS dans cet environnement. Le premier essai Webpack standard rencontre une erreur Windows `EPERM` sur un dossier généré. |
| PostgreSQL et parcours complet | PostgreSQL est inaccessible sur le port 5434 et le moteur Docker est indisponible. Les opérations réelles de session, de catalogue, de persistance des copies et de lecture du dashboard restent à vérifier avec la base. |

Le contrôle de production a utilisé `npm run build -- --webpack`, avec un `distDir` d'audit et les options temporaires `webpackBuildWorker: false`, `workerThreads: true` et `cpus: 2`. Les répertoires des routes ont été préparés dans la sortie d'audit pour contourner les erreurs de création de dossiers.

## Documentation livrée

- [README et démarrage](../README.md)
- [Architecture, circulation des requêtes et responsabilités](architecture/SYSTEM_ARCHITECTURE.md)
- [Modèle de données, relations et contraintes](database/DATABASE_DESIGN.md)
- [Règles métier et parcours](business-logic/BUSINESS_LOGIC.md)
- [Contrats HTTP](api/API_DOCUMENTATION.md)
- [Pages et composants frontend](frontend/FRONTEND_GUIDE.md)
- [Décisions d'architecture](decisions/ARCHITECTURE_DECISIONS.md)
- [Couverture et points ouverts](PROJECT_STATUS.md)

## Prochaines étapes

1. Vérifier la disponibilité des services sur TCP et exécuter les parcours avec PostgreSQL sur une base isolée. Prioriser la session révoquée, les rôles, l'autorisation de lecture des copies, le dépôt texte après un dépôt photo et la remontée du dashboard.
2. Exécuter les contrôles de type, les tests, les schémas Prisma et le build Next dans un environnement de CI reproductible. Ajouter un contrôle de disponibilité des dépendances.
3. Établir la baseline de migrations SQL avec comparaison des contraintes additionnelles et exercice de restauration.
4. Intégrer les événements d'activité métier idempotents. Poursuivre la séparation des routeurs et des composants selon leurs parcours.
5. Traiter les sessions d'examen et le QCM adaptatif à partir de leurs modèles et des contrats d'usage documentés.
