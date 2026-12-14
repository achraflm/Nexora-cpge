import '@cnc/common'
import { createHash } from 'node:crypto'
import bcrypt from 'bcrypt'
import { PrismaClient as AuthClient } from '../services/auth-user-service/src/generated/prisma'
import { PrismaClient as CatalogClient } from '../services/catalog-course-service/src/generated/prisma'
import { PrismaClient as ExamClient } from '../services/exam-submission-service/src/generated/prisma'
import { PrismaClient as AnalyticsClient } from '../services/analytics-streak-service/src/generated/prisma'
import { localDate, updateStreak } from '../services/analytics-streak-service/src/streak'

const auth = new AuthClient()
const catalog = new CatalogClient()
const exam = new ExamClient()
const analytics = new AnalyticsClient()
const clients = [auth, catalog, exam, analytics]

// Identifiants stables pour rendre les relances sans doublons et préserver les modifications.
function id(name: string) {
  const hash = createHash('sha256').update(`nexora-demo-v1:${name}`).digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}

function utcDay(isoDate: string, daysAgo: number, hour = 14): Date {
  const date = new Date(`${isoDate}T${String(hour).padStart(2, '0')}:30:00Z`)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return date
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Données de démonstration réservées au développement local.')
  const studentHash = await bcrypt.hash('Nexora-Etudiant-2026!', 12)
  const adminHash = await bcrypt.hash('Nexora-Admin-2026!', 12)
  await auth.user.upsert({
    where: { email: 'admin.demo@example.test' }, update: {},
    create: { id: id('admin'), firstName: 'Samir', lastName: 'Démo', email: 'admin.demo@example.test', passwordHash: adminHash, role: 'ADMIN', administrator: { create: { privilegeLevel: 3, assignedSubjects: ['MATH', 'PHYS', 'SI', 'INFO'], department: 'Équipe pédagogique fictive' } } },
  })
  const subjects = [
    {
      code: 'MATH' as const, name: 'Mathématiques', title: 'Suites et raisonnement',
      statement: 'Calculer la somme des entiers de 1 à n.', answer: 'La somme vaut n(n+1)/2.',
      extraExercises: [
        { suffix: '002', statement: 'Montrer par récurrence que $\\sum_{k=1}^n k^2 = \\frac{n(n+1)(2n+1)}{6}$.', answer: 'Initialisation à $n=1$, puis hérédité immédiate.' },
        { suffix: '003', statement: 'Déterminer la limite de $u_n = \\left(1 + \\frac{1}{n}\\right)^n$ lorsque $n \\to +\\infty$.', answer: 'Par passage au logarithme, $u_n \\to e$.' },
        { suffix: '004', statement: 'Étudier la diagonalisabilité de $A = \\begin{pmatrix} 2 & 1 \\\\ 0 & 2 \\end{pmatrix}$.', answer: 'Seule valeur propre $2$, sous-espace propre de dimension $1 < 2$, donc non diagonalisable.' },
      ],
    },
    {
      code: 'PHYS' as const, name: 'Physique', title: 'Mécanique du point',
      statement: 'Exprimer la vitesse après une accélération constante a durant t.', answer: 'v(t)=v_0+at.',
      extraExercises: [
        { suffix: '002', statement: 'Établir la fonction de transfert d’un filtre RC passe-bas.', answer: '$H(j\\omega) = \\frac{1}{1 + j\\omega RC}$.' },
        { suffix: '003', statement: 'Exprimer l’énergie mécanique d’un oscillateur harmonique libre non amorti.', answer: '$E_m = \\frac{1}{2}m\\dot{x}^2 + \\frac{1}{2}kx^2 = \\text{cste}$.' },
      ],
    },
    {
      code: 'SI' as const, name: 'Sciences de l’ingénieur', title: 'Systèmes du premier ordre',
      statement: 'Identifier le gain statique de H(p)=K/(1+Tp).', answer: 'Le gain statique est K.',
      extraExercises: [
        { suffix: '002', statement: 'Déterminer le temps de réponse à 5 % d’un système du premier ordre de constante de temps $\\tau$.', answer: '$t_{5\\%} \\approx 3\\tau$.' },
        { suffix: '003', statement: 'Calculer l’erreur statique pour une entrée échelon d’un système de classe 1.', answer: 'L’erreur de position est nulle.' },
      ],
    },
    {
      code: 'INFO' as const, name: 'Informatique', title: 'Complexité algorithmique',
      statement: 'Quelle est la complexité d’un parcours simple de n éléments ?', answer: 'La complexité est linéaire, O(n).',
      extraExercises: [
        { suffix: '002', statement: 'Donner la complexité temporelle moyenne et au pire cas du tri fusion.', answer: '$O(n\\log n)$ dans tous les cas.' },
        { suffix: '003', statement: 'Écrire une requête SQL comptant les étudiants par filière.', answer: '`SELECT filiere, COUNT(*) FROM students GROUP BY filiere;`' },
      ],
    },
  ]

  const allExercisesBySubject: Record<string, string[]> = { MATH: [], PHYS: [], SI: [], INFO: [] }
  for (const [index, subject] of subjects.entries()) {
    const row = await catalog.subject.upsert({ where: { code: subject.code }, update: {}, create: { code: subject.code, name: subject.name, coeffMP: 1, coeffPSI: 1, coeffTSI: 1 } })
    for (const level of ['SUP', 'SPE'] as const) {
      const key = `${subject.code}-${level}`
      await catalog.chapter.upsert({ where: { id: id(`chapter-${key}`) }, update: {}, create: { id: id(`chapter-${key}`), subjectId: row.id, studyLevel: level, domainName: 'Données pédagogiques fictives', title: `${subject.title} — exemple ${level}`, targetFilieres: ['MP', 'PSI', 'TSI'], orderIndex: index + 1 } })
      await catalog.lesson.upsert({ where: { id: id(`lesson-${key}`) }, update: {}, create: { id: id(`lesson-${key}`), chapterId: id(`chapter-${key}`), title: subject.title, contentLatex: `Exemple pédagogique fictif. ${subject.answer}`, estimatedDurationMin: 30, orderIndex: 1 } })
      const baseExId = id(`exercise-${key}`)
      await catalog.exercise.upsert({ where: { ref: `DEMO-${key}-001` }, update: {}, create: { id: baseExId, ref: `DEMO-${key}-001`, lessonId: id(`lesson-${key}`), difficulty: 1, statementLatex: subject.statement, hintsLatex: ['Revenir à la définition du cours.'], solutionLatex: subject.answer } })
      allExercisesBySubject[subject.code].push(baseExId)
      for (const [extraIdx, extra] of subject.extraExercises.entries()) {
        const extraId = id(`exercise-${key}-${extra.suffix}`)
        await catalog.exercise.upsert({
          where: { ref: `DEMO-${key}-${extra.suffix}` }, update: {},
          create: { id: extraId, ref: `DEMO-${key}-${extra.suffix}`, lessonId: id(`lesson-${key}`), difficulty: Math.min(4, extraIdx + 2), statementLatex: extra.statement, hintsLatex: ['Appliquer le théorème du cours.'], solutionLatex: extra.answer },
        })
        allExercisesBySubject[subject.code].push(extraId)
      }
    }
    await catalog.referenceBook.upsert({ where: { id: id(`book-${subject.code}`) }, update: {}, create: { id: id(`book-${subject.code}`), subjectId: row.id, title: `Fiche de référence fictive — ${subject.name}`, authors: 'Équipe de démonstration Nexora', targetFilieres: ['MP', 'PSI', 'TSI'], studyLevel: 'BOTH', summaryAndAdvice: 'Donnée de test pour vérifier les relations du catalogue.' } })
  }

  const today = localDate(new Date())
  const profiles = [
    ['amina', 'Amina', 'Bennani', 'MP', 'SUP', 14, 18],
    ['yassine', 'Yassine', 'Alaoui', 'MP', 'SPE', 11, 16],
    ['salma', 'Salma', 'Idrissi', 'PSI', 'SUP', 9, 14],
    ['ilyas', 'Ilyas', 'Amrani', 'PSI', 'SPE', 16, 21],
    ['nour', 'Nour', 'El Fassi', 'TSI', 'SUP', 7, 12],
    ['adam', 'Adam', 'Mansouri', 'TSI', 'SPE', 12, 15],
  ] as const

  const recentCatalog = {
    SUP: [
      { section: 'cours' as const, documentId: 'pdf-MATH-SUP-ensembles-et-applications', part: 'course' as const, title: 'Ensembles et applications', subjectCode: 'MATH' as const },
      { section: 'cours' as const, documentId: 'pdf-MATH-SUP-ensembles-et-applications', part: 'td' as const, title: 'Exercices — Logique et ensembles', subjectCode: 'MATH' as const },
      { section: 'cours' as const, documentId: 'pdf-SI-SUP-sciences-de-lingenieur', part: 'course' as const, title: 'Sciences de l’ingénieur — Cours Sup', subjectCode: 'SI' as const },
      { section: 'cours' as const, documentId: 'pdf-INFO-SUP-algorithmique-de-base', part: 'course' as const, title: 'Algorithmique de base', subjectCode: 'INFO' as const },
    ],
    SPE: [
      { section: 'cours' as const, documentId: 'pdf-MATH-SPE-reduction-dendomorphismes', part: 'course' as const, title: 'Réduction des endomorphismes', subjectCode: 'MATH' as const },
      { section: 'cours' as const, documentId: 'pdf-MATH-SPE-reduction-dendomorphismes', part: 'td' as const, title: 'TD — Réduction des endomorphismes', subjectCode: 'MATH' as const },
      { section: 'cours' as const, documentId: 'pdf-INFO-SPE-sql-structured-query-language', part: 'course' as const, title: 'SQL — Structured Query Language', subjectCode: 'INFO' as const },
      { section: 'annales' as const, documentId: 'cnc-mp-2014-info', part: 'statement' as const, title: 'CNC MP 2014 — Informatique', subjectCode: 'INFO' as const },
    ],
  }

  const demoSubmissions = [
    { kind: 'td' as const, type: 'TD_SUBMITTED' as const, resourceId: 'demo/td/logique-ensembles-01', title: 'TD 01 — Logique et ensembles', latex: '\\section*{Exercice 1}\nSoit $f : E \\to F$ une application. On montre que $f(A \\cap B) \\subset f(A) \\cap f(B)$.' },
    { kind: 'probleme' as const, type: 'PROBLEM_SUBMITTED' as const, resourceId: 'demo/probleme/polynomes-tchebychev', title: 'Problème — Polynômes de Tchebychev', latex: 'Pour tout $\\theta \\in \\mathbb{R}$, $T_n(\\cos\\theta) = \\cos(n\\theta)$ et $T_{n+2}(X) = 2XT_{n+1}(X) - T_n(X)$.' },
    { kind: 'concours' as const, type: 'CONCOURS_SUBMITTED' as const, resourceId: 'demo/concours/cnc-2023-maths-1', title: 'CNC 2023 — Mathématiques I (Partie A)', latex: '\\section*{Partie A}\nLa série $\\sum \\frac{(-1)^n}{n}$ converge d’après le critère spécial des séries alternées.' },
    { kind: 'td' as const, type: 'TD_SUBMITTED' as const, resourceId: 'demo/td/mecanique-point-02', title: 'TD 02 — Cinématique et dynamique du point', latex: '\\section*{Bilan des forces}\nEn projection sur $\\vec{u}_r$, $m(\\ddot{r} - r\\dot{\\theta}^2) = -\\frac{GMm}{r^2}$.' },
    { kind: 'probleme' as const, type: 'PROBLEM_SUBMITTED' as const, resourceId: 'demo/probleme/reduction-endomorphismes', title: 'Problème — Réduction et exponentielle de matrice', latex: 'Si $A = P D P^{-1}$ avec $D$ diagonale, alors $\\exp(tA) = P \\exp(tD) P^{-1}$.' },
    { kind: 'concours' as const, type: 'CONCOURS_SUBMITTED' as const, resourceId: 'demo/concours/cnc-2024-phys-1', title: 'CNC 2024 — Physique I (Thermodynamique)', latex: '\\section*{Premier principe}\nEn régime permanent, $\\Delta h + \\Delta e_c + \\Delta e_p = w_u + q$.' },
    { kind: 'probleme' as const, type: 'PROBLEM_SUBMITTED' as const, resourceId: 'demo/probleme/filtrage-fourier', title: 'Problème — Filtrage linéaire et spectre', latex: 'Le gain en décibels vaut $G_{\\text{dB}}(\\omega) = 20\\log_{10}|H(j\\omega)|$.' },
    { kind: 'td' as const, type: 'TD_SUBMITTED' as const, resourceId: 'demo/td/systemes-asservis-03', title: 'TD 03 — Réponse indicielle du 1er ordre', latex: 'Pour $H(p) = \\frac{K}{1 + \\tau p}$, la réponse indicielle vaut $s(t) = K(1 - e^{-t/\\tau})u(t)$.' },
  ]

  for (const [index, [slug, firstName, lastName, filiere, enrolledYear, streakLength]] of profiles.entries()) {
    const user = await auth.user.upsert({
      where: { email: `${slug}.demo@example.test` }, update: {},
      create: {
        id: id(`user-${slug}`), firstName, lastName, email: `${slug}.demo@example.test`,
        passwordHash: studentHash, role: 'STUDENT',
        student: { create: { filiere, enrolledYear, cpgeCenter: 'Centre CPGE de démonstration', accessAllYears: true } },
      },
    })

    // 1. Journal d'activité riche sur 45 jours avec série continue récente garantie jusqu'à aujourd'hui
    const activeDaySet = new Set<string>()
    const subjectWeights = [1.45, 1.15, 0.9, 1.0] // MATH, PHYS, SI, INFO
    for (let offset = 44; offset >= 0; offset--) {
      // Assure une série continue de `streakLength` jours jusqu'à aujourd'hui, puis quelques jours de pause réalistes avant
      const inCurrentStreak = offset < streakLength
      if (!inCurrentStreak && offset === streakLength) continue // rupture propre avant la série en cours
      if (!inCurrentStreak && (offset + index) % 4 === 0) continue

      const date = new Date(`${today}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() - offset)
      const dayKey = date.toISOString().slice(0, 10)
      activeDaySet.add(dayKey)

      // 1 à 2 matières travaillées par jour actif pour un radar équilibré et réaliste
      const primaryIdx = (offset + index) % subjects.length
      const daySubjects = offset % 2 === 0 ? [primaryIdx, (primaryIdx + 1) % subjects.length] : [primaryIdx]
      for (const [slot, subjIdx] of daySubjects.entries()) {
        const subjectCode = subjects[subjIdx].code
        const baseMin = Math.round((35 + ((offset * 7 + index * 11 + slot * 13) % 5) * 15) * subjectWeights[subjIdx])
        const lessonsRead = slot === 0 && (offset + index) % 3 !== 2 ? 1 : 0
        await analytics.dailyActivityLog.upsert({
          where: { userId_activityDate_subjectCode: { userId: user.id, activityDate: date, subjectCode } },
          update: { studyMinutes: baseMin, lessonsRead },
          create: {
            id: id(`log-${slug}-${dayKey}-${subjectCode}`),
            userId: user.id, activityDate: date, subjectCode,
            lessonsRead, studyMinutes: baseMin,
          },
        })
      }
    }

    const orderedDays = [...activeDaySet].sort()
    let streak = { currentStreak: 0, longestStreak: 0, lastActiveDate: null as string | null }
    for (const day of orderedDays) streak = updateStreak(streak, day)
    await analytics.userStreak.upsert({
      where: { userId: user.id },
      update: { currentStreak: streak.currentStreak, longestStreak: streak.longestStreak, lastActiveDate: new Date(`${today}T00:00:00Z`) },
      create: { userId: user.id, currentStreak: streak.currentStreak, longestStreak: streak.longestStreak, lastActiveDate: new Date(`${today}T00:00:00Z`) },
    })

    // 2. Derniers documents consultés (4 documents par compte démo)
    const docs = recentCatalog[enrolledYear]
    for (const [docIdx, doc] of docs.entries()) {
      const openedAt = utcDay(today, docIdx, 18 - docIdx * 2)
      await analytics.recentDocument.upsert({
        where: { userId_section_documentId_part: { userId: user.id, section: doc.section, documentId: doc.documentId, part: doc.part } },
        update: { title: doc.title, subjectCode: doc.subjectCode, openedAt },
        create: { userId: user.id, section: doc.section, documentId: doc.documentId, part: doc.part, title: doc.title, subjectCode: doc.subjectCode, openedAt },
      })
    }

    // 3. Exercices validés (catalog.exerciseAttempt + catalog.studentActivityEvent)
    let eventDay = 0
    for (const subject of subjects) {
      const exIds = allExercisesBySubject[subject.code]
      const solvedCount = Math.min(exIds.length, 3 + ((index + subject.code.length) % 3))
      for (let i = 0; i < solvedCount; i++) {
        const exerciseId = exIds[i]
        const occurredAt = utcDay(today, eventDay % Math.max(streakLength, 10), 16)
        eventDay++
        await catalog.exerciseAttempt.upsert({
          where: { id: id(`attempt-${slug}-${subject.code}-${i}`) },
          update: { attemptedAt: occurredAt },
          create: {
            id: id(`attempt-${slug}-${subject.code}-${i}`),
            userId: user.id, exerciseId, usedMode: i % 2 === 0 ? 'BIBMATH' : 'PDF',
            hintUsed: i % 3 === 1, resolutionStatus: i % 3 === 1 ? 'WITH_HINT' : 'MASTERED',
            timeSpentSec: 240 + i * 90, attemptedAt: occurredAt,
          },
        })
        await catalog.studentActivityEvent.upsert({
          where: { userId_type_resourceId: { userId: user.id, type: 'EXERCISE_RESOLVED', resourceId: exerciseId } },
          update: { occurredAt },
          create: { userId: user.id, type: 'EXERCISE_RESOLVED', resourceId: exerciseId, subjectCode: subject.code, occurredAt },
        })
      }
    }

    // 4. Copies déposées et problèmes rédigés (exam.studyWork + exam.studentActivityEvent)
    const submissionCount = 5 + (index % 4) // 5 à 8 copies selon le profil
    for (let i = 0; i < Math.min(submissionCount, demoSubmissions.length); i++) {
      const sub = demoSubmissions[i]
      const occurredAt = utcDay(today, (i * 2 + index) % 18, 17)
      await exam.studyWork.upsert({
        where: { userId_kind_resourceId: { userId: user.id, kind: sub.kind, resourceId: sub.resourceId } },
        update: { title: sub.title, latex: sub.latex },
        create: {
          userId: user.id, kind: sub.kind, resourceId: sub.resourceId,
          title: sub.title, latex: sub.latex, transcriptionStatus: 'ok',
        },
      })
      await exam.studentActivityEvent.upsert({
        where: { userId_type_resourceId: { userId: user.id, type: sub.type, resourceId: sub.resourceId } },
        update: { occurredAt },
        create: { userId: user.id, type: sub.type, resourceId: sub.resourceId, occurredAt },
      })
    }
  }
  // Les sujets publics existants restent référencés par le catalogue local de l'interface.
  console.log('Base fictive prête : 7 comptes, 4 matières, chapitres/exercices, copies rédigées, documents récents et séries à jour.')
}

main().catch(error => { console.error(error); process.exitCode = 1 }).finally(async () => { await Promise.all(clients.map(client => client.$disconnect())) })
