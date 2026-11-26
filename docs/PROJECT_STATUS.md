# État du projet Nexora CPGE

État du code examiné le 19 novembre 2026. La colonne « État » décrit la couverture fonctionnelle. Les contrôles effectivement exécutés et leurs limites figurent dans le [rapport d'audit](FINAL_AUDIT_REPORT.md).

| Parcours | État | Couverture et limites |
| --- | --- | --- |
| Identité et comptes | Implémenté | Inscription MP, PSI et TSI, profil SUP/SPE, connexion, sessions révocables et gestion administrative. Les routes d'administration vérifient le rôle. |
| Cours, TD et tentatives | Implémenté sur le contenu publié | Parcours PDF et Bibm@th selon la ressource, déclaration de résolution et sauvegarde des tentatives. La couverture éditoriale est surtout MPSI/SUP et MP/SPE. |
| Ressources et classiques | Implémenté | Import et publication de supports, conversion de certaines sources, publication de classiques avec preuve éditoriale et progression individuelle. La disponibilité des documents dépend des données et des fichiers privés importés. |
| Annales et entraînement | Partiel | Consultation des PDF, navigation et chronomètre dans l'interface. Les sessions d'examen serveur, rendus formels et barèmes sont réservés par des routes 501. |
| Copies personnelles | Implémenté | Enregistrement privé de LaTeX ou de photos et export LaTeX. La transcription automatique nécessite un fournisseur Vision configuré côté serveur. |
| Dashboard, activité et streak | Implémenté | Journal, ventilation par matière, documents récents et jours civils de Casablanca. Les compteurs agrègent des signaux de l'interface. |
| Contact et errata | Implémenté | Tickets, réponses, transitions, historique et notifications internes. |
| Ouvrages de référence | Partiel | Modèle Prisma et présentation partielle. Le catalogue serveur des ouvrages répond 501. |
| Pochettes et fiches | Partiel | Fonctionnalités stockées localement dans le navigateur. La synchronisation entre appareils reste à développer. |
| QCM adaptatif, projet 15 | Partiel | Calculs d'adaptation et de répétition espacée testés. Les modèles existent. Les routes de sessions, de maîtrise et de gestion des questions répondent 501. |
| Fondation NestJS | Partiel | Workspaces et infrastructure de départ. Les parcours ci-dessus passent par la pile Express. |

## Points ouverts

| Priorité | Constat | Suite prévue |
| --- | --- | --- |
| Haute | L'initialisation Prisma et les scripts SQL complémentaires évoluent séparément. | Établir une baseline versionnée avec comparaison des relations, contraintes et index sur une base de test. |
| Moyenne | Des routeurs et écrans combinent encore plusieurs responsabilités. | Extraire les responsabilités par parcours après validation de leurs contrats. |
| Moyenne | Des routes exposent des modèles prévus pour des fonctionnalités qui répondent 501. | Définir les parcours et leurs critères d'acceptation avant d'activer les sessions d'examen, les ouvrages et le QCM adaptatif. |

Pour les points de départ techniques, voir les [contrats HTTP](api/API_DOCUMENTATION.md), les [règles métier](business-logic/BUSINESS_LOGIC.md) et le [modèle de données](database/DATABASE_DESIGN.md).
