# Base de données

L’Express actif utilise une base PostgreSQL et six schémas logiques. Les URLs `*_DATABASE_URL` choisissent le schéma. Chaque `backend/services/*/prisma/schema.prisma` définit ses entités et génère son client sous `src/generated/prisma`. Le `db.ts` local instancie ce client. Les données de démo et de catalogue se chargent par des scripts distincts.

## Identité et cours

```mermaid
erDiagram
  USER ||--o| STUDENT : profil
  USER ||--o| ADMINISTRATOR : profil
  USER ||--o{ REFRESH_TOKEN : sessions
  SUBJECT ||--o{ CHAPTER : programme
  CHAPTER ||--o{ LESSON : contient
  LESSON ||--o{ EXERCISE : propose
  EXERCISE ||--o{ EXERCISE_ATTEMPT : tentatives
  SUBJECT ||--o{ REFERENCE_BOOK : ouvrages
  SUBJECT ||--o{ EDUCATIONAL_RESOURCE : ressources
```

| Modèle | Clés, champs et contraintes |
| --- | --- |
| `User` | UUID, e-mail unique, prénom, nom, hash bcrypt, rôle, état de désactivation, version de session, profil et préférences. Nom d’utilisateur unique. |
| `Student` / `Administrator` | `userId` PK et FK vers User, cascade. Centre, filière, année et drapeau d’accès côté étudiant. Privilège, matières et département côté admin. L’exclusivité du profil est assurée par le cas d’usage de création. |
| `RefreshToken` | UUID, `userId` indexé et FK cascade, hash unique, expiration, révocation, version de session. |
| `Subject` / `Chapter` | Matière à PK entière et code unique, nom et coefficients par filière. Chapitre à UUID, FK matière, niveau, titre, domaine, filières cibles et ordre. Index matière/niveau. |
| `Lesson` / `Exercise` | UUID, contenu LaTeX et éditorial JSON facultatif. Leçon → chapitre et exercice → leçon en cascade. L’exercice a une référence unique, une difficulté, des indices, un corrigé et des URL PDF. |
| `ExerciseAttempt` / `ReferenceBook` | UUID. Essai → exercice en cascade, utilisateur indexé, mode, indice, résultat déclaré et temps. Livre → matière, titre, auteurs, édition, niveau, filières, conseil et PDF facultatif. |
| `ExternalResource` | UUID, URL source unique, matière/niveau/type indexés, titre, ordre, état et liens PDF. |
| `EducationalResource` / `ChapterMaterial` | UUID, publication et révision. Ressource à FK matière, clé privée de stockage unique, hash source, annexes JSON et états de conversion, index publication/filière/matière/type/date. Support à classification matière/niveau/chapitre, PDF binaire ou texte LaTeX, index publication/matière/niveau/chapitre. |
| `ClassicProblem` / `ClassicProgress` / `ClassicReview` | Problème à UUID, FK matière et chapitre facultatif, statut, revision et preuves JSON. Progression PK `(problemId, userId)`, favoris, notes et repères. Audit UUID, FK problème, acteur, transition, date. Index par état/matière/niveau, utilisateur/date et problème/date. |

## Examens, copies, contact et QCM

```mermaid
erDiagram
  CNC_EXAM ||--o{ EXAM_SESSION : ouvre
  CNC_EXAM ||--o{ WRITTEN_SUBMISSION : recueille
  EXAM_SESSION o|--o| WRITTEN_SUBMISSION : associe
  CONTACT_TICKET ||--o{ CONTACT_MESSAGE : contient
  CONTACT_TICKET ||--o{ NOTIFICATION : produit
  QCM_QUESTION ||--o{ QCM_CHOICE : propose
  QCM_QUESTION ||--o{ QCM_ANSWER : correspond
  QCM_SESSION ||--o{ QCM_ANSWER : contient
```

| Modèle | Clés, champs et contraintes |
| --- | --- |
| `CncExam` / `ExamSession` / `WrittenSubmission` | UUID. Examen avec type, durée, URLs, index année/filière/épreuve. Session avec FK examen, utilisateur indexé, dates et délai. Rendu avec FK examen, FK session facultative unique, utilisateur indexé, texte/scan, note et remarques. Modèles prévus pour les routes 501. |
| `StudyWork` | PK `(userId, kind, resourceId)`. Titre, LaTeX, statut de transcription, photo et MIME facultatifs, date de mise à jour. Index utilisateur/date décroissante. `resourceId` accepte les identifiants textuels des interfaces. |
| `ContactTicket` / `ContactMessage` / `Notification` | UUID. Le ticket est stocké dans `contact_messages`, avec catégorie, statut, titre, données historiques et références, index utilisateur et statut. Le message du fil vit dans `contact_thread_messages`, FK ticket cascade et index ticket/date/ID. Notification FK ticket cascade, destinataire et date de lecture indexés. |
| `UserStreak` / `DailyActivityLog` | Le streak est identifié par l’UUID utilisateur, avec dates civiles PostgreSQL `date` et compteurs. Le journal a un UUID et une unicité utilisateur/date/matière, avec cinq compteurs. |
| `RecentDocument` / `ActivityReceipt` | PK utilisateur/section/document/partie et index utilisateur/date pour les documents. PK utilisateur/clé pour les reçus d’idempotence. |
| `QcmQuestion` / `QcmChoice` / `QcmAnswer` | UUID. La question stocke contenu, difficulté, temps cible et identifiants catalogue, index chapitre/difficulté. Les choix ont une FK question en cascade. Les réponses référencent une question et une session, avec cascade depuis la session, et stockent choix, résultat, temps et maîtrise. |
| `QcmSession` / `QcmMastery` / `QcmSpacedRepetition` | Session UUID, utilisateur indexé, chapitre, difficulté, score et bilan JSON. Maîtrise PK utilisateur/chapitre. Révision PK utilisateur/question, échéance indexée avec utilisateur, étape, intervalle, facteur. |

Les relations des diagrammes sont des FK Prisma dans un même service. `userId` hors auth et les identifiants de chapitre du QCM sont des liens applicatifs. Le modèle du QCM ne définit pas de FK sur `QcmAnswer.choiceId` ni `QcmSpacedRepetition.questionId`. Les contraintes de cohérence correspondantes restent à décider avec l’orchestration. Catalogue et analytics ont des enums de matière à périmètres différents (`CHEM` et `LANG` respectivement). Les commentaires de plage tels que difficulté 1–4 ne constituent pas des contraintes SQL.

## Initialisation et mise à niveau

`npm run db:generate` génère les clients et `npm run db:migrate` applique les migrations versionnées. La baseline reprend les opérations des anciens scripts, y compris le contrôle des couples MPSI/SUP et MP/SPE et la reprise des fils de contact. Voir le [guide de la baseline](DATABASE_BASELINE.md).

Comparer l’inventaire du catalogue PostgreSQL à une base reconstruite par les migrations. Sauvegarder et tester la restauration avant une mise à niveau. Évaluer les nouveaux index sur des plans d’exécution et des volumes réalistes.
