# Contrats HTTP

Le navigateur utilise les routes Next de même origine. Les routes de la gateway Express ci-dessous sont préfixées par `/api`. Elles exigent `Authorization: Bearer <jwt>` sauf santé et endpoints `/auth/*` listés. Les écritures via Next vérifient l’origine configurée. Les erreurs Express prennent la forme `{error, message, details?}`. Les adaptateurs Next peuvent répondre `{message}`.

| Code | Signification courante |
| --- | --- |
| 400 | Corps, filtre ou identifiant invalide, ou règle métier de saisie |
| 401 | Session absente, expirée ou révoquée |
| 403 | Rôle ou origine refusé, ou accès direct au service |
| 404 | Route ou objet introuvable ou invisible à l’acteur |
| 409 | Conflit d’unicité, de révision ou d’état |
| 413 / 415 | Taille ou format non accepté |
| 429 | Limite de requêtes à la gateway |
| 500 / 503 | Erreur interne générique ou dépendance indisponible |
| 501 | Route réservée à une fonctionnalité qui reste à implémenter |

## Santé de la gateway

| Méthode et chemin | Accès | Réponse |
| --- | --- | --- |
| GET `/health/live` | Public | 200 `alive` si la gateway répond |
| GET `/health/ready` ou `/health` | Public | 200 `ready` ou 503 `not_ready` |
| GET `/health/details` | Secret interne | 200 `ok` ou `degraded`, 503 `unavailable`, 403 sans le secret |

Les chemins ci-dessus utilisent le préfixe `/api`. Les réponses publiques contiennent uniquement le champ `status`. Le détail, les dépendances obligatoires et les procédures de test sont documentés dans le [guide de santé de la gateway](../architecture/GATEWAY_HEALTH.md).

## Identité

| Méthode et chemin | Entrée | Résultat / accès |
| --- | --- | --- |
| POST `/auth/register` | `firstName,lastName,email,password,cpgeCenter,enrolledYear,filiere` | 201 profil et paire de jetons, public |
| POST `/auth/login` | `email,password` | 200 profil et paire de jetons, public |
| POST `/auth/session` | `refreshToken` | 200 profil et access token, possession du jeton |
| POST `/auth/refresh` | `refreshToken` | 200 nouvelle paire, possession du jeton |
| POST `/auth/logout` | `refreshToken` | 204 révocation, possession du jeton |
| GET / PATCH `/users/me` | PATCH avec champs de profil partiels | Profil courant |
| PATCH `/users/me/password` | `currentPassword,newPassword` | 204, sessions révoquées |
| PATCH `/users/me/deactivate` | — | 204, rôle étudiant |
| GET / POST `/users` | GET `page,pageSize,q,role,status`. POST avec identité, rôle, mot de passe et profil selon le rôle | Page de profils / 201, admin |
| GET / PATCH `/users/:id` | UUID, identité et champs étudiants pour PATCH | Profil, admin |
| PATCH `/users/:id/status` | UUID et `{active}` | Profil, admin |

`POST /internal/access` est un appel direct gateway → auth derrière le secret interne. Il vérifie `userId,role,sessionVersion` et répond 204 si la session est valide.

## Catalogue

| Méthode et chemin | Entrée | Résultat / accès |
| --- | --- | --- |
| GET `/catalog/chapters` | `subject,level,filiere` facultatifs | `{chapters,materials}`, compte connecté |
| POST `/catalog/exercises/:id/attempts` | UUID exercice et `{requestId,resolutionStatus,usedMode,hintUsed}`. Réutiliser le même UUID `requestId` pour une relance. | 204, étudiant. 409 si le contenu diffère pour le même identifiant de requête. |
| GET `/catalog/resources` | `subject,level,type` facultatifs | `{resources,total}`, compte connecté |
| GET `/catalog/educational-resources` | `track,subject,type,q,sort` | Liste selon publication et rôle |
| GET `/catalog/educational-resources/:id[/file]` | UUID, options de fichier | Métadonnées ou fichier, visibilité selon publication et rôle |
| POST `/catalog/educational-resources/inspect` | Multipart, fichier | Format et taille, admin |
| POST `/catalog/educational-resources` | Multipart, métadonnées, fichier et annexes | 201 ressource, admin |
| PATCH `/catalog/educational-resources/:id` | Métadonnées | Ressource modifiée, admin |
| PUT `/catalog/educational-resources/:id/file` | Multipart, nouvelle source et annexes | Ressource et nouvel état de conversion, admin |
| POST `/catalog/educational-resources/:id/retry` | UUID | Relance la conversion, admin |
| DELETE `/catalog/educational-resources/:id` | UUID | Suppression, admin |
| GET / POST `/catalog/chapter-materials` | POST multipart `metadata` et fichier PDF si applicable | Liste / 201 support, admin |
| PATCH / DELETE `/catalog/chapter-materials/:id` | UUID et révision, multipart en PATCH | Support ou 204, admin |
| GET `/catalog/chapter-materials/:id/file` | UUID | PDF publié pour l’étudiant, accès étendu pour admin |
| GET `/catalog/classical-problems` | Filtres `subject,level,track,chapter,difficulty,type,q,correction,personal,state` | Classiques visibles |
| GET `/catalog/classical-problems/:id` ou `/:id/document/:kind` sur cette collection | UUID, `statement` ou `correction` | Fiche ou PDF selon droits et validation |
| POST `/catalog/classical-problems` | Fiche conforme à `problemInput` | Création, admin |
| PATCH `/catalog/classical-problems/:id` | `{revision,problem}` | Fiche mise à jour, admin |
| POST `/catalog/classical-problems/:id/review` | `{revision,state,note}` | Transition, admin |
| GET `/catalog/classical-problems/:id/reviews` | UUID | Historique, admin |
| PUT `/catalog/classical-problems/:id/progress` | Statut, favoris, sauvegarde, notes et repères selon le schéma `progressInput` | Progression personnelle, étudiant |

Les endpoints génériques sujets, chapitres par ID, leçons, exercices par ID, livres et CRUD de catalogue générique répondent 501. Les ressources actives ont leurs propres contrats dans [le guide d’import](../README-ressources.md) et [le guide des classiques](../README-classical-library.md).

## Copies et analytics

| Méthode et chemin | Entrée | Résultat / accès |
| --- | --- | --- |
| GET `/exams/study-work` | Sans filtre pour la liste, sinon `kind,resourceId` | Métadonnées ou détail / `null`, propriétaire |
| PUT `/exams/study-work` | `kind,resourceId`, JSON `{latex,title?,transcriptionStatus?}` ou formulaire avec `photo?` | Copie mise à jour, propriétaire |
| GET `/exams/study-work/photo` | `kind,resourceId` | Photo ou 404, propriétaire |
| POST `/analytics/activities` | `document_opened` ou `study_minute` avec `subjectCode` et `eventId`. `document_opened` ajoute `document`. | 204, étudiant. Les événements métier sont enregistrés dans les services propriétaires. |
| GET `/analytics/me/summary` | — | Totaux, streak, matières, heatmap, historique et documents |
| GET `/analytics/me/streak` et `/analytics/me/subjects` | — | Série et record ou agrégats par matière |
| GET `/analytics/me/heatmap` | `year` facultatif | Année et minutes par jour |

Les routes formelles d’examen, création de session, remise, mise à jour et liste des rendus ainsi que l’édition des examens répondent 501. En Projet 15, `POST /qcm/sessions`, `POST /qcm/sessions/:id/answers`, `POST /qcm/sessions/:id/finish`, `GET /qcm/flash`, `GET /qcm/mastery` et `POST /qcm/questions`, `PATCH /qcm/questions/:id` répondent 501. L’édition des questions exige le rôle admin.

## Contact

| Méthode et chemin | Entrée | Résultat / accès |
| --- | --- | --- |
| POST `/contact/tickets` | `{title,category,description,targetEntityRef?}` | 201 `{id}`, étudiant |
| GET `/contact/tickets/mine`, `/contact/admin/tickets` | `category,status,q,studentId,date,page` | `{items,count,pageSize}`, filtre propriétaire ou admin |
| GET `/contact/admin/tickets/statistics` | — | Comptages et tickets récents, admin |
| GET `/contact/tickets/:id` | UUID | Ticket, propriétaire ou admin |
| GET / POST `/contact/tickets/:id/messages` | GET `before?`, POST `{text}` | Page de messages / 201 réponse |
| PATCH `/contact/tickets/:id/read` | `{through}` | `{ok:true}`, curseur du fil |
| PATCH `/contact/admin/tickets/:id/status` | `{status}` | Ticket, admin |
| GET `/contact/notifications` | — | `{items,unread}` pour le compte |
| PATCH `/contact/notifications/:id/read` | UUID | `{ok:true}` ou 404 |

Les chemins détails, messages et lecture ont aussi des variantes `/contact/admin/tickets/:id…` réservées aux administrateurs.

## Adaptateurs navigateur

Next expose `/api/auth/:action`, `/api/users/*`, `/api/contact/*`, `/api/classical-problems/*`, `/api/resources/*`, `/api/study`, `/api/analytics`, `/api/study-work` et `/api/image-to-latex`. `/api/study?exercise=<uuid>` reçoit les tentatives. `/api/study-work?kind=…&resourceId=…&file=photo|latex` permet les téléchargements. `GET /api/image-to-latex` renvoie `{configured}`. Son POST authentifié accepte un JPEG et produit `{latex,status}` quand un fournisseur est branché. Les réponses de connexion navigateur exposent le profil et placent la session dans un cookie.
