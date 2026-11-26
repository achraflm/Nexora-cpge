# Architecture système

## Chemin actif

```mermaid
flowchart TD
  Browser["Navigateur"]
  Next["Next.js · pages et routes /api"]
  Gateway["Gateway Express · /api"]
  Services["Services Express par domaine"]
  Postgres["PostgreSQL · schéma par service"]
  Files["Stockage privé · convertisseur Docker"]
  Browser --> Next --> Gateway --> Services
  Services --> Postgres
  Services --> Files
```

Le navigateur reçoit les interfaces React et appelle les routes de même origine sous `frontend/app/api`. Le serveur Next lit le cookie de session, demande un JWT à Identity dans le backend Express, puis relaie les appels. Les handlers HTTP vérifient l’origine des écritures et bornent les corps selon leur parcours. Le rendu de la page d’accueil charge directement le profil et le résumé d’activité via la gateway.

| Port local | Processus dans `backend/` | Responsabilité |
| --- | --- | --- |
| 4000 | `gateway` | CORS, quotas Redis par IP et par utilisateur, validation HS256, contrôle d’état auprès d’auth, identité interne et routage |
| 4001 | `auth-user-service` | Comptes, profils, session et administration des utilisateurs |
| 4002 | `catalog-course-service` | Cours, TD, imports, ressources, classiques et déclarations de résolution |
| 4003 | `exam-submission-service` | Copies personnelles `StudyWork` et déclaration des routes d’examen |
| 4004 | `analytics-streak-service` | Activités, historiques, séries et dashboard |
| 4005 | `admin-contact-service` | Tickets, fils, transitions et notifications internes |
| 4006 | `adaptive-qcm-service` | Moteur d’adaptation testé et routes réservées pour les sessions |
| 4007 | `document-worker` | Traitement des documents en file et sonde HTTP privée |

La gateway retire `/api`, écarte les en-têtes d’identité du client, vérifie JWT et version de session, puis transmet l’identité au service. Chaque service exige le secret interne pour ses routes métier et de disponibilité. Les branches administratives contrôlent aussi le rôle côté service. La gateway publie des sondes distinctes de vie et de disponibilité et protège le détail par le secret interne. Voir le [guide de santé de la gateway](GATEWAY_HEALTH.md).

## Responsabilités et dépendances

| Couche | Entrées et responsabilités | Exemples |
| --- | --- | --- |
| Présentation | Pages React, formulaires, lecture PDF, routeurs HTTP, sérialisation | `frontend/app`, `study-work.routes.ts` |
| Application | Exécute les cas d’usage et délimite les transactions | `auth.service.ts`, `activities.ts`, `study-work.service.ts`, `dashboard.ts` |
| Domaine | Règles de calcul et de validation testables indépendamment de la base | `streak.ts`, `dashboard-summary.ts`, `classical-policy.ts`, `adaptive-engine.ts` |
| Infrastructure et persistance | Configuration, Prisma, PostgreSQL, conversion et fichiers privés | `packages/common`, `db.ts`, `prisma/`, `resource-files.ts`, `resource-converter.ts` |
| Code commun déployé avec les deux applications | Programme, sections LaTeX et métadonnées de l’échantillon | `shared/academic` |

Les services possèdent chacun leur client Prisma. Les références entre domaines sont des identifiants logiques. Les annales et certains documents de cours catalogue sont des PDF publics statiques. Les photos de copies et certains supports sont des colonnes PostgreSQL. Les fichiers d’autres ressources sont sur disque privé. Le convertisseur de ressources utilise un conteneur local. La configuration Vision est optionnelle côté serveur Next. Compose fournit Redis pour les [quotas de la gateway](../security/RATE_LIMITING.md) et MinIO pour l’infrastructure locale.

## Fondation NestJS

`microservices/` contient son propre workspace, une gateway de santé sur 5100, six applications sur 5101 à 5106, des schémas Prisma de départ et une infrastructure séparée. Les modules métier du site actif restent desservis par Express. Voir [les décisions](../decisions/ARCHITECTURE_DECISIONS.md) et [la configuration de la fondation](../../microservices/README.md).
