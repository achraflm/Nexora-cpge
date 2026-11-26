# Baseline PostgreSQL du backend Express

Les migrations `backend/services/*/prisma/migrations/` sont la source de vérité pour reconstruire la base. Chaque `schema.prisma` décrit le modèle exposé au client Prisma et doit évoluer dans le même changement que ses migrations. Chaque service dispose de son historique `_prisma_migrations` dans son schéma PostgreSQL. La fondation NestJS sous `microservices/` provisionne ses propres bases et rôles avec `infrastructure/postgres/init.sql` et possède des modèles Prisma de départ indépendants.

| Workspace | Schéma | URL de connexion |
| --- | --- | --- |
| `auth-user-service` | `auth` | `AUTH_DATABASE_URL` |
| `catalog-course-service` | `catalog` | `CATALOG_DATABASE_URL` |
| `exam-submission-service` | `exam` | `EXAM_DATABASE_URL` |
| `analytics-streak-service` | `analytics` | `ANALYTICS_DATABASE_URL` |
| `admin-contact-service` | `contact` | `CONTACT_DATABASE_URL` |
| `adaptive-qcm-service` | `qcm` | `QCM_DATABASE_URL` |

Chaque URL se termine par le paramètre `schema` du service. Les références entre services restent des identifiants logiques. Les migrations n’ont donc pas d’ordre global obligatoire entre workspaces. Dans chaque workspace, Prisma applique les dossiers par ordre lexical. Contact applique `0_baseline` puis `20261121000100_ticket_thread_backfill`.

## Ancien SQL et écarts constatés

Le dépôt ne contenait aucun historique Prisma Migrate avant cette baseline. L’ancien `prisma db push` et les scripts autonomes partageaient la responsabilité du DDL, avec des effets différents selon l’ordre d’exécution. Les fichiers historiques sont conservés à leur emplacement d’origine. Les migrations ci-dessous reprennent leur comportement pris en charge.

| Ancien SQL | Emplacement dans l’historique Prisma |
| --- | --- |
| `auth-user-service/prisma/account-management.sql` | `auth/0_baseline` inclut les champs de profil, préférences et versions de session. Le tableau `users.targetConcours` conserve `NOT NULL` et son défaut vide. |
| `admin-contact-service/prisma/ticket-threads.sql` | `contact/0_baseline` crée la structure du fil. La migration suivante reprend les questions et réponses historiques, avec identifiants stables et protection contre les doublons. |
| `catalog-course-service/prisma/classical-library.sql` | `catalog/0_baseline` inclut `CHEM`, les tables, index et relations de la bibliothèque. Le script ancien utilisait les actions `NO ACTION` par défaut sur ses FK et des noms d’index non cités. La baseline prend les noms et actions Prisma observés en développement, dont `ON DELETE SET NULL` pour le chapitre facultatif et `ON UPDATE CASCADE`. `classic_problems.tracks` conserve `NOT NULL`. |
| `catalog-course-service/prisma/resource-constraints.sql` | `catalog/0_baseline` installe `educational_resources_track_level_check` sur la table cible. Les seuls couples valides sont MPSI/SUP et MP/SPE. |
| `exam-submission-service/prisma/digital-workspace.sql`, `digital-workspace-scans.sql`, `digital-workspace-recognition.sql`, `digital-workspace-other.sql`, `study-work-scans.sql` | `exam/0_baseline` inclut les tables de numérisation, les champs de scan et de reconnaissance, les valeurs d’énumération et le lien composite vers `study_work` avec son index. `recognizer`, présent dans deux scripts historiques, est créé une seule fois. |

Le `CHECK` catalogue et le `NOT NULL` SQL sur les deux listes sont des ajouts explicites aux migrations. Prisma 6 déclare les listes mais son DDL généré et sa comparaison ne garantissent pas ces contraintes SQL. Le transfert des messages historiques est une migration de données. Aucun déclencheur utilisateur ni routine applicative n’a été relevé dans les six schémas inspectés. Les transactions utilisant `pg_advisory_xact_lock` appellent une fonction PostgreSQL native. Les valeurs `uuid()` et `@updatedAt` relèvent du client Prisma, tandis que les défauts SQL tels que `now()` et les séquences relèvent du serveur.

## Initialiser une nouvelle base

Depuis `backend/`, configurer les six URLs sur une base PostgreSQL 16 vide et démarrer l’instance. Le rôle de migration doit pouvoir créer les schémas ou en être propriétaire.

```sh
npm ci
npm run db:migrate
npm run db:check
npm run db:generate
```

`db:migrate` exécute `prisma migrate deploy` dans les six workspaces. `db:check` contrôle l’historique et fait échouer la commande si la base diffère du modèle sur les objets reconnus par Prisma. `npm run db:migrate -w <workspace>` et `npm run db:check -w <workspace>` ciblent un seul service. Les jeux de données de démonstration sont indépendants des migrations.

## Ajouter une migration

1. Modifier `schema.prisma` et générer le brouillon avec `npm exec -w <workspace> -- dotenv -e ../../.env -- prisma migrate dev --create-only --name <nom>` sur une base de développement jetable. Utiliser une base shadow distincte si le rôle ne peut pas en créer une.
2. Examiner le SQL avant de l’appliquer. Ajouter dans ce même historique les contraintes, index ou autres objets PostgreSQL hors du modèle Prisma, ainsi que les transformations de données nécessaires. Séparer les étapes si une valeur d’énumération nouvellement ajoutée doit être validée avant son utilisation ou si l’opération interdit une transaction.
3. Rejouer sur une base vide et tester la montée de version sur une copie représentative lorsque la migration touche des données présentes. Committer ensemble le modèle et la nouvelle migration. Conserver les migrations appliquées et leurs noms. Les déploiements utilisent `db:migrate`.

## Comparer les schémas

Créer une référence PostgreSQL 16 jetable avec le même commit, appliquer toutes les migrations et lancer `npm run db:check` sur cette référence. Utiliser une connexion de lecture pour inspecter la cible. Depuis `backend/`, exporter le catalogue des deux bases avec `psql`. Les variables de connexion sont des DSN PostgreSQL natifs pour `psql`, sans le paramètre Prisma `schema`.

```sh
psql "$REFERENCE_PG_DSN" -XqAt -v ON_ERROR_STOP=1 -f scripts/schema-inventory.sql > reference.jsonl
psql "$TARGET_PG_DSN" -XqAt -v ON_ERROR_STOP=1 -f scripts/schema-inventory.sql > cible.jsonl
diff -u reference.jsonl cible.jsonl
```

La requête est en lecture seule. Elle compare tables, colonnes par nom, types, défauts, nullabilité, clés primaires et étrangères avec leurs actions, contraintes uniques et `CHECK`, index, énumérations, séquences, déclencheurs et routines. Elle exclut les données, l’ordre physique des colonnes et les tables de suivi Prisma. Utiliser aussi `pg_dump --schema-only` pour examiner les objets ou privilèges propres au déploiement, comme les rôles, les extensions hors des six schémas et les politiques. Une comparaison Prisma vide ne suffit pas à valider le SQL complémentaire.

### Vérification du rejeu initial

Sur une instance PostgreSQL 16 jetable, les sept migrations ont créé les six schémas. `db:check` a réussi dans chaque workspace. L’inventaire du rejeu correspond à celui de la base locale inspectée en lecture seule, soit 39 tables, 358 colonnes, 68 contraintes, 78 index, 28 énumérations et une séquence, répartis dans six schémas. PostgreSQL a rejeté une ressource MP/SUP.

Le seed de démonstration et les intégrations des scans et de la bibliothèque de classiques ont réussi sur la base reconstruite. L’intégration des scans utilise `DIGITAL_TEST_DATABASE_URL` pointant vers le schéma `exam` d’une base jetable nommée `nexora_workspace_test`. L’intégration des classiques utilise `CATALOG_DATABASE_URL` et requiert une matière `CHEM` de test. Sur une seconde base jetable, la procédure d’adoption Contact a repris une question et une réponse historiques. Une relance n’a ajouté aucun doublon.

## Adopter une base existante

1. Sauvegarder la base et vérifier la restauration sur une instance isolée. Relever l’historique déjà enregistré par schéma. Comparer le clone restauré avec une base reconstruite. Si une migration a déjà été enregistrée, conserver sa ligne et son fichier.
2. Si un schéma ancien diverge, préparer un SQL de convergence versionné pour ce déploiement. Examiner les contraintes, les valeurs existantes et l’impact des verrous avant d’appliquer le SQL sur le clone. Pour le passage à cette baseline, vérifier en particulier les couples catalogue invalides, les tableaux `NULL`, et les actions ou noms de FK et d’index des classiques. Un diff Prisma peut aider à préparer le SQL. Ne pas exécuter sa sortie automatiquement. Refaire la comparaison et tester les parcours applicatifs sur le clone.
3. Pour chaque schéma préexistant dont la définition a été vérifiée, enregistrer la création historique sans rejouer le DDL avec `npm exec -w <workspace> -- dotenv -e ../../.env -- prisma migrate resolve --applied 0_baseline`. Laisser la migration de reprise Contact en attente pour que `npm run db:migrate` copie les données historiques si nécessaire. Pour les schémas neufs, laisser `db:migrate` appliquer la baseline normalement.
4. Après répétition complète sur le clone, appliquer la procédure approuvée en fenêtre de maintenance, avec sauvegarde et plan de restauration. Refaire `db:check`, la comparaison et les tests métier. Garder `migrate reset` et `db push` hors du provisionnement et des mises à niveau.
