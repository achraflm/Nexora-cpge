# Intégration à CNC Platform

L'API de l'espace documentaire est préfixée par `/api/digital-workspace` côté navigateur et par `/api/exams/workspace` sur la passerelle. Chaque chemin exige une session étudiante. Le service vérifie le propriétaire du dossier, du document et de la version avant l'accès.

| Étape | Interface |
| --- | --- |
| Dossier et métadonnées | `POST /folders` puis `POST /documents`. Les types couvrent cours, copie TD, concours, exercice et autre. Réutiliser les références académiques. |
| Originaux | `PUT /documents/:id/source` avec un PDF ou un lot de photos. La source est privée et gardée octet pour octet. |
| Reconnaissance locale | `POST /documents/:id/processing` avec `{"action":"start","provider":"cv"}` lorsque le document expose ce fournisseur. Le worker renvoie l'état et l'étape via `GET /documents/:id`. |
| Relecture | `GET /documents/:id/versions/:number` et `GET /documents/:id/pages/:page`. Recadrer et corriger avec `POST /documents/:id/versions` en indiquant la version de base. |
| Export | Demander PDF, HTML ou LATEX sur `POST /documents/:id/exports`, puis télécharger sur `GET /documents/:id/exports/:format` quand le travail a abouti. |
| Dépôt rapide | `PUT /documents/:id/scan` lance un scan photo. La confirmation relie éventuellement la copie au travail et à la pochette correspondants. |

Le tableau des blocs est ordonné. Les coordonnées sont rapportées à l'aperçu de la même page, auquel l'API d'origine donne accès. Les scores sont des indicateurs internes et la révision renvoie également les avertissements de reconnaissance. Le job peut être annulé ou relancé. Un job interrompu peut être repris après l'expiration du bail, jusqu'au plafond de tentatives. Les opérations écrites passent par la passerelle et le proxy de même origine. [Contrôles d’accès et confidentialité](SECURITY_AND_PRIVACY.md)

`GET /documents/:id/versions/:number/regions` donne l'index de lecture avec l'identifiant, le type, la page, les coordonnées, le score disponible, le statut et la référence du recadrage. Une relation `questionId` rattache les blocs suivants à la question de la même bande de lecture lorsqu'elle existe. Les statuts distinguent une reconnaissance, une région à vérifier, une expression illisible, un recadrage source, une région sans score ou une version validée.
