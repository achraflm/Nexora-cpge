# Santé de la gateway Express

La pile active sous `backend/` sert le frontend Next.js. Le projet NestJS sous `microservices/` possède ses propres sondes et son propre déploiement.

| Endpoint de la gateway | Accès | Réponse |
| --- | --- | --- |
| `GET /api/health/live` | Public | 200 `{"status":"alive"}` quand le processus HTTP répond, même si PostgreSQL, Redis ou un service est indisponible. Utiliser cette sonde pour les décisions de redémarrage. |
| `GET /api/health/ready` | Public | 200 `{"status":"ready"}` quand Auth et sa connexion PostgreSQL répondent et que Redis applique les quotas. Sinon, 503 `{"status":"not_ready"}`. Utiliser cette sonde pour décider de l’admission du trafic. |
| `GET /api/health` | Public | Alias de `/api/health/ready`. L’ancien inventaire public a été déplacé vers le détail protégé. |
| `GET /api/health/details` | En-tête `x-internal-secret` | 200 avec `status: ok` si toutes les sondes passent, 200 avec `status: degraded` si seuls des domaines non bloquants échouent, 503 avec `status: unavailable` si Auth ou Redis échoue. Un secret absent ou erroné donne 403. |

Le détail contient un tableau `services`. Chaque entrée comprend un nom logique (`service`), le caractère bloquant (`required`), le résultat (`status`) et les dépendances sondées (`dependencies`). Un service est `up`, `down` ou `timeout`. PostgreSQL est `up` si le service confirme la connexion, `down` si le service signale un échec ou dépasse son délai de requête, et `unknown` si la gateway ne peut pas obtenir de résultat du service. Une entrée sans dépendance PostgreSQL a `dependencies: {}`. Les réponses ne contiennent ni hôte, ni port, ni URL de connexion, ni erreur brute. Garder les ports des services et du worker privés et réserver l’en-tête interne à la supervision côté serveur.

Le détail expose aussi `dependencies.redis`, `up` ou `down`. La sonde exécute une opération de quota sur une clé dédiée à durée de vie courte. Voir le [guide des quotas](../security/RATE_LIMITING.md).

## Dépendances et périmètre des sondes

| Processus | Dépendances actives | Effet d’une panne |
| --- | --- | --- |
| `auth-user-service` | PostgreSQL via `AUTH_DATABASE_URL` | Bloque la disponibilité globale. La gateway appelle Auth pour vérifier l’état de la session sur chaque requête authentifiée. |
| `catalog-course-service` | PostgreSQL via `CATALOG_DATABASE_URL`. Stockage privé pour les fichiers et Docker pour certaines conversions. | Affecte le catalogue, les ressources et les conversions. |
| `exam-submission-service` | PostgreSQL via `EXAM_DATABASE_URL`. Worker de numérisation pour exécuter les travaux mis en file. | Affecte les copies et l’espace documentaire. Le worker peut tomber en panne alors que l’API accepte encore les dépôts. |
| `analytics-streak-service` | PostgreSQL via `ANALYTICS_DATABASE_URL` | Affecte le suivi et les tableaux de bord. |
| `admin-contact-service` | PostgreSQL via `CONTACT_DATABASE_URL` | Affecte les tickets, les messages et les notifications. |
| `adaptive-qcm-service` | Serveur HTTP. Les routes métier renvoient actuellement 501 et n’utilisent pas le client PostgreSQL préparé. | Affecte l’accès au domaine QCM. |
| `document-worker` | PostgreSQL via `EXAM_DATABASE_URL`. Docker et image de traitement pour les traitements et exports. Python et modèles locaux pour la reconnaissance configurée. | Affecte le traitement asynchrone des documents. Le port HTTP privé est `DOCUMENT_WORKER_PORT` (4007 par défaut), et la gateway peut le joindre via `DOCUMENT_WORKER_URL`. |

La gateway ne possède pas de client PostgreSQL. Chaque processus qui utilise la base exécute `SELECT 1` avec son client Prisma existant. Son `GET /health` reste une sonde HTTP de vie. Son `GET /ready`, protégé par le secret interne, répond 204 si la sonde réussit et 503 si PostgreSQL échoue ou si le délai de 750 ms est dépassé. Une requête Prisma déjà lancée reste seule en vol jusqu’à sa résolution, même si la réponse HTTP a déjà expiré. La sonde vérifie la connectivité. Elle ne vérifie pas les migrations, les fichiers de ressources, les conversions Docker, l’inférence OCR ou l’avancement de la file.

La gateway sonde chaque cible au plus une fois par fenêtre de cinq secondes après la fin de la dernière sonde. Les appels concurrents partagent la même requête. La disponibilité sonde Auth et Redis. Le détail vérifie les cibles en parallèle, avec 1,5 seconde au maximum par service HTTP et le délai configuré pour Redis. Un changement d’état peut donc apparaître après l’expiration du résultat mémorisé. Les réponses de supervision sont marquées `Cache-Control: no-store`.

Lors d’un déploiement progressif, déployer les services avec leur route interne `/ready` et configurer Redis avant la gateway.

## Essais locaux

Démarrer la pile Express selon le README. Exécuter les appels suivants depuis un réseau de confiance après avoir chargé `INTERNAL_SECRET` dans le terminal. Utiliser la valeur configurée côté serveur et ne pas la transmettre au navigateur.

```sh
curl -i http://localhost:4000/api/health/live
curl -i http://localhost:4000/api/health/ready
curl -i -H "x-internal-secret: $INTERNAL_SECRET" http://localhost:4000/api/health/details
```

Tous les endpoints renvoient 200 quand les services sont joignables et les connexions PostgreSQL et Redis répondent. Sans en-tête, le détail renvoie 403. Attendre au moins cinq secondes entre un changement local et le prochain contrôle.

1. Sur une pile locale, exécuter `docker compose stop postgres` depuis `backend/`. La vie reste à 200, la disponibilité et le détail passent à 503. Auth signale PostgreSQL `down`. Exécuter `docker compose start postgres` puis vérifier le retour à 200.
2. Pour isoler une panne, démarrer les workspaces dans des terminaux distincts avec `npm run start -w <workspace>` et lancer le worker avec `npm run documents:worker -w exam-submission-service`. Arrêter uniquement le service de contact ou le worker. La disponibilité reste à 200 et le détail passe à `degraded`, avec le processus concerné `down`. Arrêter Auth fait passer la disponibilité à 503. Le script `npm run dev` utilise `concurrently -k`, qui arrête les processus voisins lorsqu’un processus quitte.
3. Depuis `backend/`, exécuter `npm test -w gateway`. Les tests utilisent des serveurs HTTP locaux et couvrent notamment l’absence de réponse, un contrôle PostgreSQL qui tarde, une panne partielle et le rafraîchissement des résultats.
