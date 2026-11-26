# Guide frontend

Next.js App Router orchestre les pages et routes serveur. React 19 assure le rendu et les interactions, TypeScript les contrats statiques, Tailwind et les CSS locales le style. Les composants affichent les formules via KaTeX et les documents via PDF.js.

| Route | Entrée principale | Responsabilité |
| --- | --- | --- |
| `/` | `DashboardShell`, `HomeDashboard`, `StudentDrawer` | Accueil authentifié, bibliothèque de parcours, dashboard et profil |
| `/login`, `/signup` | `LoginPage`, `SignUpPage` | Session navigateur et inscription |
| `/admin` | `AdminPage`, `AdminBackOffice` | Comptes, tickets, contenus et outils administratifs |
| `/parametres` | `SettingsPage` | Préférences, profil et mot de passe |
| `/pochettes`, `/pochettes/copie` | `PochettesWorkspace`, écran de copie | Fiches locales et consultation des dépôts |
| `/api/*` | `app/api/**/route.ts` | Session, contrôle de requête et adaptation vers la gateway |

`app/layout.tsx` pose la structure générale. Les pages protégées appellent `requireSession()` côté serveur. `SessionProvider` partage le profil public aux composants clients. Les formulaires, sélections et états de chargement restent dans les composants. Le cache React de `getSession()` déduplique les appels d’un même rendu serveur. Les fiches locales sont gérées par `pochette-storage.ts`. La session et les copies persistent côté serveur.

## Parcours à suivre dans le code

| Parcours | Composants et modules |
| --- | --- |
| Cours, TD et exercices | `CourseExerciseQcmDoubleMode`, `ChapterMaterials`, `CourseLatex`, `ExercisePdfTemplate`, `lib/published-courses.ts` |
| Ressources et classiques | `ResourceCatalog`, `ResourceAdmin`, `ClassicalLibrary`, `ClassicalLibraryAdmin`, `lib/educational-resources.ts`, `lib/classical-library.ts` |
| Annales et lecture | `ConcoursPdfExamViewer`, `CoursePdfReader`, `ProblemPdfReader`, `components/document-studio`, manifestes dans `lib` |
| Activité | `HomeDashboard`, `StreakBadge`, `ActivityBar`, `lib/study-activity.ts` |
| Copies | `StudyWorkDeposit`, `StudyWorkRender`, `DepositedPochettes`, `lib/study-work.ts` |
| Messagerie | `TicketInbox`, `ContactAdminTemplate` |

## Intégration et conventions

- Côté navigateur, appeler les chemins de même origine documentés dans [l’API](../api/API_DOCUMENTATION.md). Les modules de domaine de `lib/` encapsulent une partie de ces appels. Les clients n’obtiennent pas les JWT de la gateway.
- Côté serveur, `server-auth.ts` gère les cookies et la connexion à la gateway. `api-request.ts` regroupe l’origine, le type MIME et la lecture bornée des corps pour les routes d’étude. `study-api-proxy.ts` relaie le JSON d’étude authentifié. Les proxys de fichiers préservent leurs en-têtes spécifiques.
- `DocumentStudio` regroupe le moteur PDF, le défilement, les préférences, les pages visibles et la barre d’outils. Les assets du moteur sont copiés par `postinstall`.
- Les fichiers purs `shared/academic` sont utilisés par les deux applications. Le build Next se lance depuis `frontend/` mais résout ce répertoire frère. Garder le dépôt complet dans le contexte de build.
- Respecter les feuilles et composants du parcours existant. Extraire les comportements d’abord, puis l’affichage par sections avec des tests sur les interactions. Les écrans les plus volumineux comportent encore plusieurs responsabilités.
