# Règles métier

Le [cahier des charges](../cdc.pdf) décrit les fonctionnalités attendues. Cette page décrit les parcours du code actuel et leurs limites.

## Identité et accès académique

Un visiteur s’inscrit avec nom, prénom, e-mail, mot de passe, centre, filière MP/PSI/TSI et année SUP/SPE. `schemas.ts` contrôle et normalise les entrées. `auth.service.ts` crée le profil étudiant et la session dans une transaction. `users.service.ts` hache le mot de passe avec bcrypt et protège les changements de profil. Une adresse déjà utilisée donne 409. Une connexion invalide donne 401. Le refresh opaque est stocké haché. La rotation révoque l’ancien jeton. La session Next utilise une vérification dédiée sans rotation à chaque rendu. Un changement de mot de passe ou une désactivation incrémente la version de session et révoque les refresh tokens. L’administrateur peut lister, créer, modifier et désactiver des comptes. Une transaction sérialisable protège le dernier administrateur actif.

```mermaid
sequenceDiagram
  participant B as Navigateur
  participant N as Serveur Next
  participant G as Gateway
  participant A as Auth
  B->>N: Connexion
  N->>G: POST /auth/login
  G->>A: Vérifier et créer la session
  A-->>N: Profil et jetons via gateway
  N-->>B: Profil et cookie HttpOnly
  B->>N: Ouvrir un écran protégé
  N->>A: Résoudre la session via gateway
  A-->>N: Profil et JWT de requête
```

SUP/SPE désigne l’année de référence du profil et le niveau des contenus. Le catalogue ne lie pas l’autorisation de lecture à l’année d’inscription. Les filtres de niveau et filière limitent la recherche. La couverture éditoriale varie selon la matière et le parcours, principalement MPSI/SUP et MP/SPE.

## Cours, exercices et ouvrages

L’étudiant connecté sélectionne une matière et un niveau dans `CourseExerciseQcmDoubleMode`. `published-courses.ts` sélectionne les chapitres avec leçons éditoriales, les exercices associés, le dernier essai de l’utilisateur et les supports publiés. Le mode PDF utilise le document disponible. Le mode Bibm@th présente énoncé, indications et correction. L’étudiant déclare `MASTERED`, `WITH_HINT` ou `TO_REVIEW` avec le mode et l’usage d’un indice. Le service valide la déclaration et l’existence de l’exercice éditorial, puis crée un `ExerciseAttempt`. Une tentative invalide donne 400, un exercice indisponible 404. Il s’agit d’une auto-évaluation. Le temps enregistré par cette route vaut zéro.

Un administrateur peut importer des ressources pédagogiques et créer des supports de chapitre PDF ou LaTeX. Les supports suivent le programme partagé et une révision protège les modifications concurrentes. Les ressources passent par des états de conversion et de publication. Les lecteurs étudiants voient les entrées publiées et disponibles. Voir [le guide d’import](../README-ressources.md). La section ouvrages possède un modèle `ReferenceBook` et des éléments de présentation. Les endpoints de catalogue des ouvrages répondent 501.

## Annales, classiques et copies

`ConcoursPdfExamViewer` lit les manifestes et les PDF de concours, dont les annales CNC. Le lecteur gère le parcours d’entraînement et le chronomètre côté interface. Pour la bibliothèque de classiques, le catalogue distingue soumission éditoriale, validation et publication. `classical-policy.ts` contrôle les preuves d’origine et droits, le niveau, l’attribution et l’état des PDFs vérifiés. Un corrigé non vérifié est masqué dans les réponses étudiantes. Les étudiants enregistrent une progression par problème. Le [guide de la bibliothèque](../README-classical-library.md) détaille la procédure éditoriale.

Un utilisateur authentifié identifie une copie par type `td`, `concours` ou `probleme` et par identifiant de ressource. Il dépose du LaTeX, une photo ou les deux. Le backend dérive le propriétaire de la session, vérifie la cible syntaxique, normalise les fins de ligne, puis valide la présence de contenu et le format de l’image. `study-work.service.ts` utilise un upsert PostgreSQL par utilisateur et ressource. Un dépôt texte conserve la photo précédente. La liste omet le texte et l’image. La lecture détaillée donne `null` quand la copie manque. Une photo absente donne 404. Le BFF peut formater le LaTeX en téléchargement `.tex`. Les routes formelles `ExamSession` et `WrittenSubmission` pour les échéances, rendus et barèmes répondent 501.

## Activité, streak et dashboard

Les lecteurs envoient à `activities.ts` les ouvertures et minutes actives. Un verrou transactionnel par utilisateur protège le journal d’engagement et un reçu déduplique les UUID. Une ouverture de cours peut augmenter le compteur de lectures une fois par document et jour. Catalogue et Examen enregistrent les événements de résolution, de complétion et de dépôt dans leurs transactions métier. Voir les [règles des événements et compteurs](ACTIVITY_EVENTS_AND_COUNTERS.md).

```mermaid
flowchart TD
  Event["Activité valide"] --> Receipt{"Reçu déjà présent ?"}
  Receipt -->|Oui| Done["Répondre 204"]
  Receipt -->|Non| Log["Écrire journal et document éventuel"]
  Log --> Streak["Mettre à jour le streak si nécessaire"] --> Done
```

`dashboard.ts` lit un instantané PostgreSQL de l’engagement et interroge les événements métier de Catalogue et Examen. `dashboard-summary.ts` calcule les totaux annuels, la ventilation par matière, les minutes par date, huit lignes récentes et quatre documents récents. Le streak regroupe les jours d’activité à Casablanca. Une série dont le dernier jour est aujourd’hui ou hier reste visible. Sinon, seul le record est conservé à l’affichage.

## Contact et errata

Un étudiant connecté envoie un titre, une catégorie, une description et éventuellement une référence de contenu. `tickets.ts` crée le ticket `OPEN` et son premier message dans une opération Prisma imbriquée. L’étudiant voit ses tickets. L’administrateur consulte et filtre les demandes, répond et avance `OPEN → IN_PROGRESS → RESOLVED`. Une demande résolue refuse les nouveaux messages. Une réponse administrative crée une notification interne dans la même transaction. L’interface peut marquer les messages comme lus jusqu’à un ID appartenant au fil. Les erreurs attendues incluent 404 pour un ticket inaccessible et 409 pour une transition invalide. Aucun parcours d’envoi d’e-mail n’est branché à ce traitement.

## QCM et espace personnel

Le moteur Projet 15 calcule une maîtrise bornée, ajuste la difficulté et calcule les intervalles 1, 3, 7, 21 jours. Ses fonctions sont pures et testées. Les tables Prisma existent. Les endpoints de session, maîtrise, flash et gestion des questions répondent 501. Les interactions QCM présentes dans l’interface utilisent les données locales du parcours concerné. Les pochettes et certaines préférences restent dans le stockage navigateur. La transcription JPEG optionnelle côté Next utilise le fournisseur Vision configuré et renvoie un brouillon LaTeX avant dépôt.
