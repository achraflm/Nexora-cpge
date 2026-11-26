import { Calculator, Flask, Gear, TerminalWindow } from '@phosphor-icons/react'
import { Award, Building2, Zap, BookOpen as LucideBookOpen, Trophy as LucideTrophy } from 'lucide-react'
import type { ConcoursExamItem } from '@/components/ConcoursPdfExamViewer'
import type { ConcoursId } from '@/components/ui/glassmorphic-folder-cards'
import type { CourseItem } from '@/lib/course-types'

export interface SubjectItem {
  id: 'maths' | 'physique' | 'si' | 'info'
  name: string
  shortCode: string
  icon: typeof Calculator
  colorClasses: {
    border: string
    bgLight: string
    bgDark: string
    text: string
    badge: string
    accentGradient: string
  }
  coeffs: string
  description: string
}

// --------------------------------------------------------------------------
// 0. CONCOURS DEFINITIONS & DATA (CNC, MINES, CENTRALE, CCINP, X-ENS)
// --------------------------------------------------------------------------
export interface ConcoursItem {
  id: ConcoursId
  name: string
  shortName: string
  country: string
  badgeText: string
  targetSchools: string
  description: string
  streams: string
  accentColor: string
  gradient: string
  badgeBg: string
  cardBorder: string
  icon: React.ComponentType<{ className?: string }>
  logoUrl: string
  logoDarkGlow: string
  logoBorderDark: string
}

export const CONCOURS_LIST: ConcoursItem[] = [
  {
    id: 'cnc',
    name: 'Concours National Commun',
    shortName: 'CNC (Maroc)',
    country: 'Maroc',
    badgeText: 'Maroc • Concours Officiel',
    targetSchools: 'EMI, ENSIAS, INSEA, EHTP, ENSEM, Mines Rabat, IAV, ENSAM...',
    description: 'Le concours national d’excellence des CPGE marocaines ouvrant l’accès aux grandes écoles d’ingénieurs du Royaume.',
    streams: 'MP • PSI • TSI',
    accentColor: 'text-blue-600 dark:text-blue-400',
    gradient: 'from-blue-600 via-indigo-600 to-indigo-900',
    badgeBg: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    cardBorder: 'hover:border-blue-500/60 dark:hover:border-blue-400/60',
    icon: Award,
    logoUrl: '/logos/concours/cnc.png',
    logoDarkGlow: 'dark:shadow-none',
    logoBorderDark: 'dark:border-blue-400/40',
  },
  {
    id: 'mines',
    name: 'Concours Commun Mines-Ponts',
    shortName: 'Mines-Ponts',
    country: 'France',
    badgeText: 'France • Grandes Écoles Généralistes',
    targetSchools: 'Mines Paris, Ponts ParisTech, Télécom Paris, ISAE-Supaéro, ENSTA Paris, Mines Saint-Étienne...',
    description: 'Concours historique très sélectif regroupant 10 prestigieuses écoles d’ingénieurs généralistes françaises.',
    streams: 'MP • PSI • PC • TSI',
    accentColor: 'text-emerald-600 dark:text-emerald-400',
    gradient: 'from-emerald-600 via-teal-600 to-teal-900',
    badgeBg: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    cardBorder: 'hover:border-emerald-500/60 dark:hover:border-emerald-400/60',
    icon: Building2,
    logoUrl: '/logos/concours/mines.png',
    logoDarkGlow: 'dark:shadow-none',
    logoBorderDark: 'dark:border-red-400/40',
  },
  {
    id: 'centrale',
    name: 'Concours Centrale-Supélec',
    shortName: 'Centrale',
    country: 'France',
    badgeText: 'France • Groupe des Écoles Centrale',
    targetSchools: 'CentraleSupélec, Centrale Lyon, Centrale Nantes, Centrale Lille, Arts & Métiers, ESTP...',
    description: 'Épreuves scientifiques de haut niveau axées sur la modélisation multiphysique, la rigueur conceptuelle et l’innovation.',
    streams: 'MP • PSI • PC • TSI',
    accentColor: 'text-rose-600 dark:text-rose-400',
    gradient: 'from-rose-600 via-red-600 to-rose-950',
    badgeBg: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    cardBorder: 'hover:border-rose-500/60 dark:hover:border-rose-400/60',
    icon: Zap,
    logoUrl: '/logos/concours/centrale.webp',
    logoDarkGlow: 'dark:shadow-none',
    logoBorderDark: 'dark:border-amber-400/40',
  },
  {
    id: 'ccinp',
    name: 'Concours Communs INP (CCP)',
    shortName: 'CCINP (ex-CCP)',
    country: 'France',
    badgeText: 'France • Réseau Polytechnique INP',
    targetSchools: 'ENSEEIHT, Ensimag, Grenoble INP Phelma, ENSEIRB-MATMECA, ENSICAEN, Télécom Physique...',
    description: 'Plus de 70 grandes écoles d’ingénieurs spécialisées de référence en informatique, télécoms, électronique et mécanique.',
    streams: 'MP • PSI • PC • TSI',
    accentColor: 'text-purple-600 dark:text-purple-400',
    gradient: 'from-purple-600 via-violet-600 to-indigo-950',
    badgeBg: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    cardBorder: 'hover:border-purple-500/60 dark:hover:border-purple-400/60',
    icon: LucideBookOpen,
    logoUrl: '/logos/concours/ccinp.png',
    logoDarkGlow: 'dark:shadow-none',
    logoBorderDark: 'dark:border-purple-400/40',
  },
  {
    id: 'x-ens',
    name: 'École Polytechnique & ENS',
    shortName: 'X - ENS',
    country: 'France',
    badgeText: 'France • Sommet de l’Élite Scientifique',
    targetSchools: 'École Polytechnique (l’X), ENS Ulm, ENS Lyon, ENS Paris-Saclay, ENS Rennes...',
    description: 'Le concours scientifique le plus prestigieux et exigeant, axé sur la recherche fondamentale, la créativité et la virtuosité théorique.',
    streams: 'MP • PSI • PC',
    accentColor: 'text-amber-600 dark:text-amber-400',
    gradient: 'from-amber-600 via-orange-600 to-amber-950',
    badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    cardBorder: 'hover:border-amber-500/60 dark:hover:border-amber-400/60',
    icon: LucideTrophy,
    logoUrl: '/logos/concours/x-ens.jpg',
    logoDarkGlow: 'dark:shadow-none',
    logoBorderDark: 'dark:border-blue-400/40',
  },
]

// --------------------------------------------------------------------------
// 1. DATA: 4 MATIÈRES DU CONCOURS
// --------------------------------------------------------------------------
export const SUBJECTS: SubjectItem[] = [
  {
    id: 'maths',
    name: 'Mathématiques',
    shortCode: 'MATH',
    icon: Calculator,
    colorClasses: {
      border: 'border-blue-500/40',
      bgLight: 'bg-blue-500/10',
      bgDark: 'dark:bg-blue-500/15',
      text: 'text-blue-600 dark:text-blue-400',
      badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
      accentGradient: 'from-blue-600 to-indigo-600',
    },
    coeffs: 'MP: 12 • PSI: 10 • TSI: 10',
    description: 'Algèbre linéaire, réduction, analyse réelle et complexe, séries et espaces euclidiens.',
  },
  {
    id: 'physique',
    name: 'Physique & Chimie',
    shortCode: 'PHYS',
    icon: Flask,
    colorClasses: {
      border: 'border-cyan-500/40',
      bgLight: 'bg-cyan-500/10',
      bgDark: 'dark:bg-cyan-500/15',
      text: 'text-cyan-600 dark:text-cyan-400',
      badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
      accentGradient: 'from-cyan-600 to-blue-600',
    },
    coeffs: 'MP: 10 • PSI: 11 • TSI: 9',
    description: 'Électromagnétisme, thermodynamique, optique ondulatoire et bilans énergétiques.',
  },
  {
    id: 'si',
    name: 'Sciences Industrielles (SI)',
    shortCode: 'SI',
    icon: Gear,
    colorClasses: {
      border: 'border-emerald-500/40',
      bgLight: 'bg-emerald-500/10',
      bgDark: 'dark:bg-emerald-500/15',
      text: 'text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      accentGradient: 'from-emerald-600 to-teal-600',
    },
    coeffs: 'MP: 5 • PSI: 9 • TSI: 11',
    description: 'Systèmes asservis linéaires (SLCI), cinématique 3D, torseurs et dynamique.',
  },
  {
    id: 'info',
    name: 'Informatique & Algorithmique',
    shortCode: 'INFO',
    icon: TerminalWindow,
    colorClasses: {
      border: 'border-amber-500/40',
      bgLight: 'bg-amber-500/10',
      bgDark: 'dark:bg-amber-500/15',
      text: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      accentGradient: 'from-amber-600 to-orange-600',
    },
    coeffs: 'MP: 5 • PSI: 4 • TSI: 4',
    description: 'Algorithmique de graphes, programmation dynamique, structures et complexité.',
  },
]

// --------------------------------------------------------------------------
// 2. DATA: COURSES PER MATIÈRE
// --------------------------------------------------------------------------
export const COURSES_DATABASE: CourseItem[] = [
  // ==========================================================================
  // COURS DE SUP (1ÈRE ANNÉE CPGE) : MATHS, PHYSIQUE, SI, INFO
  // ==========================================================================
  {
    id: 'maths-sup-complexes',
    level: 'sup',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Nombres Complexes, Trigonométrie & Géométrie Vectorielle',
    subTitle: 'Algèbre Fondamentale • CPGE 1ère Année (MPSI / PCSI / PTSI / TSI 1)',
    stream: 'SUP (MPSI / PCSI / PTSI / TSI 1)',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 2,
    summary: 'Formules d’Euler et De Moivre, racines n-ièmes de l’unité, équations algébriques dans C et similitudes directes du plan.',
    pdfInfo: {
      fileName: 'SUP_Maths_Ch1_Nombres_Complexes.pdf',
      officialTitle: 'COURS CPGE 1ÈRE ANNÉE — MATHÉMATIQUES SUP',
      epreuve: 'Chapitre 1 : Nombres Complexes',
      session: 'Programme Officiel SUP',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Formules d’Euler, de Moivre et Racines n-ièmes',
        content:
          'Pour tout z dans C*, l’écriture trigonométrique z = r e^{i theta} avec r > 0 et theta in R permet d’expliciter les puissances et les racines n-ièmes dans le corps des complexes.',
        mathFormula: 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta, \\quad \\big(\\cos\\theta + i\\sin\\theta\\big)^n = \\cos(n\\theta) + i\\sin(n\\theta)',
        theorems: [
          {
            title: 'Groupe des Racines n-ièmes de l’unité',
            content:
              'L’ensemble U_n des racines n-ièmes de 1 forme un sous-groupe cyclique d’ordre n de (C*, .), engendré par omega = exp(2i pi / n).',
            math: '\\mathbb{U}_n = \\left\\{ e^{\\frac{2ik\\pi}{n}}, \\; k \\in \\{0, 1, \\dots, n-1\\} \\right\\}, \\quad \\sum_{\\omega \\in \\mathbb{U}_n} \\omega = 0 \\; (n \\ge 2)',
          },
        ],
        trap: {
          title: 'Piège Classique de 1ère Année',
          content:
            'La somme des racines n-ièmes de 1 est strictement nulle dès que n >= 2. Ne pas oublier de vérifier que la raison géométrique omega != 1 avant d’appliquer la formule de somme géométrique.',
          math: '\\sum_{k=0}^{n-1} q^k = \\frac{1 - q^n}{1 - q} \\quad \\text{valable si et seulement si } q \\neq 1',
        },
      },
      {
        title: 'II. Équations Polynomiales et Similitudes Directes',
        content:
          'Toute transformation affine du plan complexe admettant une écriture z\' = a z + b avec a in C* est une similitude directe de rapport |a| et d’angle arg(a).',
        mathFormula: 'f(z) = a z + b, \\quad k = |a|, \\quad \\theta = \\arg(a)',
      },
    ],
    exercises: [
      {
        id: 'exo-sup-cplx-1',
        refCode: 'EXO-SUP-MATH-101',
        source: 'Feuille de TD SUP — Nombres Complexes & Trigonométrie',
        difficultyStars: 2,
        title: 'Calcul de sommes trigonométriques via les exponentielles complexes',
        statement:
          'Pour tout réel x non multiple de 2pi et tout entier naturel n >= 1, calculer explicitement la somme C_n(x) = sum_{k=0}^n cos(k x) et la somme S_n(x) = sum_{k=0}^n sin(k x).',
        statementMath: [
          'C_n(x) = \\sum_{k=0}^n \\cos(kx), \\quad S_n(x) = \\sum_{k=0}^n \\sin(kx)',
          'C_n(x) + i S_n(x) = \\sum_{k=0}^n e^{ikx} = \\frac{1 - e^{i(n+1)x}}{1 - e^{ix}}',
        ],
        hints: [
          'Introduisez la somme géométrique complexe C_n(x) + i S_n(x) = sum_{k=0}^n (e^{ix})^k.',
          'Factorisez le numérateur et le dénominateur par l’exponentielle de l’angle moitié.',
          'Séparez ensuite partie réelle et partie imaginaire.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Sommation géométrique complexe',
            content:
              'Comme x n’est pas multiple de 2pi, e^{ix} != 1. La somme géométrique de premier terme 1 et de raison e^{ix} donne :',
            math: '\\sum_{k=0}^n e^{ikx} = \\frac{1 - e^{i(n+1)x}}{1 - e^{ix}}',
          },
          {
            stepTitle: 'Étape 2 : Factorisation par l’angle moitié',
            content:
              'En factorisant par e^{i(n+1)x/2} au numérateur et par e^{ix/2} au dénominateur :',
            math: '\\frac{e^{i\\frac{(n+1)x}{2}} \\left( e^{-i\\frac{(n+1)x}{2}} - e^{i\\frac{(n+1)x}{2}} \\right)}{e^{i\\frac{x}{2}} \\left( e^{-i\\frac{x}{2}} - e^{i\\frac{x}{2}} \\right)} = e^{i\\frac{nx}{2}} \\frac{\\sin\\left(\\frac{(n+1)x}{2}\\right)}{\\sin\\left(\\frac{x}{2}\\right)}',
          },
          {
            stepTitle: 'Étape 3 : Identification de C_n(x) et S_n(x)',
            content:
              'En prenant la partie réelle, on obtient la valeur de C_n(x) :',
            math: 'C_n(x) = \\frac{\\cos\\left(\\frac{nx}{2}\\right) \\sin\\left(\\frac{(n+1)x}{2}\\right)}{\\sin\\left(\\frac{x}{2}\\right)}, \\quad S_n(x) = \\frac{\\sin\\left(\\frac{nx}{2}\\right) \\sin\\left(\\frac{(n+1)x}{2}\\right)}{\\sin\\left(\\frac{x}{2}\\right)}',
          },
        ],
      },
    ],
  },
  {
    id: 'maths-sup-analyse',
    level: 'sup',
    subjectId: 'maths',
    chapterNumber: 2,
    title: 'Analyse Réelle : Continuité, Dérivation & Formule de Taylor-Young',
    subTitle: 'Analyse Réelle Fondamentale • CPGE 1ère Année (MPSI / PCSI / PTSI / TSI 1)',
    stream: 'SUP (MPSI / PCSI / PTSI / TSI 1)',
    durationEstimate: '4h 30 de travail',
    difficultyStars: 3,
    summary: 'Théorème de Rolle, théorème des accroissements finis (TAF), formule de Taylor-Young et développements limités usuels à tout ordre.',
    pdfInfo: {
      fileName: 'SUP_Maths_Ch2_Analyse_Reelle_Taylor.pdf',
      officialTitle: 'COURS CPGE 1ÈRE ANNÉE — MATHÉMATIQUES SUP',
      epreuve: 'Chapitre 2 : Analyse Réelle & Taylor',
      session: 'Programme Officiel SUP',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Théorème de Rolle et Théorème des Accroissements Finis',
        content:
          'Soit f continue sur [a, b] et dérivable sur ]a, b[. S’il existe f(a) = f(b), alors il existe c dans ]a, b[ tel que f\'(c) = 0. Le TAF généralise ce résultat aux sécantes quelconques.',
        mathFormula: '\\exists c \\in ]a, b[, \\quad f(b) - f(a) = f\'(c)(b - a)',
        theorems: [
          {
            title: 'Inégalité des Accroissements Finis (IAF)',
            content:
              'Si |f\'| est bornée par M sur ]a, b[, alors pour tous x, y dans [a, b], on a |f(x) - f(y)| <= M |x - y| (f est M-lipschitzienne).',
            math: '|f(x) - f(y)| \\le M |x - y|',
          },
        ],
      },
      {
        title: 'II. Formule de Taylor-Young & Développements Limités',
        content:
          'Si f est de classe C^n au voisinage de x_0, elle admet un développement limité d’ordre n polynomial au voisinage de x_0.',
        mathFormula: 'f(x) = \\sum_{k=0}^n \\frac{f^{(k)}(x_0)}{k!} (x - x_0)^k + o\\big((x - x_0)^n\\big)',
      },
    ],
    exercises: [
      {
        id: 'exo-sup-ana-1',
        refCode: 'EXO-SUP-MATH-201',
        source: 'Feuille de TD SUP — Dérivation & Accroissements Finis',
        difficultyStars: 3,
        title: 'Encadrement fin du logarithme et divergence de la série harmonique',
        statement:
          'En appliquant le théorème des accroissements finis à la fonction t -> ln(t) sur [k, k+1] pour k >= 1, établir que 1/(k+1) < ln(k+1) - ln(k) < 1/k. En déduire la divergence de la série harmonique.',
        statementMath: [
          '\\frac{1}{k+1} < \\ln(k+1) - \\ln(k) < \\frac{1}{k}, \\quad \\forall k \\ge 1',
          'H_n = \\sum_{k=1}^n \\frac{1}{k} > \\ln(n+1) \\xrightarrow[n \\to +\\infty]{} +\\infty',
        ],
        hints: [
          'La fonction ln est dérivable sur ]0, +inf[ et sa dérivée est 1/t.',
          'Sur [k, k+1], la dérivée 1/t est strictement décroissante.',
          'Sommez l’inégalité pour k allant de 1 à n par télescopage.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Application du TAF',
            content:
              'La fonction ln est continue sur [k, k+1] et dérivable sur ]k, k+1[. Il existe donc c in ]k, k+1[ tel que ln(k+1) - ln(k) = 1/c.',
            math: '\\exists c \\in ]k, k+1[, \\quad \\ln(k+1) - \\ln(k) = \\frac{1}{c}',
          },
          {
            stepTitle: 'Étape 2 : Encadrement par décroissance de 1/t',
            content:
              'Comme k < c < k+1 et que la fonction t -> 1/t est strictement décroissante sur R+*, on a 1/(k+1) < 1/c < 1/k.',
            math: '\\frac{1}{k+1} < \\ln(k+1) - \\ln(k) < \\frac{1}{k}',
          },
          {
            stepTitle: 'Étape 3 : Télescopage et conclusion',
            content:
              'En sommant de k=1 à n, sum_{k=1}^n (ln(k+1) - ln(k)) = ln(n+1). On en déduit H_n > ln(n+1) -> +inf.',
            math: 'H_n = \\sum_{k=1}^n \\frac{1}{k} > \\ln(n+1) \\implies \\lim_{n \\to +\\infty} H_n = +\\infty',
          },
        ],
      },
    ],
  },
  {
    id: 'phys-sup-meca',
    level: 'sup',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Mécanique du Point & Oscillateurs Harmoniques Amortis',
    subTitle: 'Mécanique Fondamentale • CPGE 1ère Année (MPSI / PCSI / PTSI / TSI 1)',
    stream: 'SUP (MPSI / PCSI / PTSI / TSI 1)',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 2,
    summary: 'Principe fondamental de la dynamique (PFD), théorèmes de l’énergie cinétique et mécanique, oscillateur harmonique amorti et résonance.',
    pdfInfo: {
      fileName: 'SUP_Physique_Ch1_Mecanique_Point_Oscillateur.pdf',
      officialTitle: 'COURS CPGE 1ÈRE ANNÉE — PHYSIQUE SUP',
      epreuve: 'Chapitre 1 : Mécanique & Oscillateurs',
      session: 'Programme Officiel SUP',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. PFD et Théorèmes Énergétiques',
        content:
          'Dans un référentiel galiléen, la résultante des forces appliquées à un point matériel M de masse m constante est égale au produit de m par son vecteur accélération.',
        mathFormula: 'm \\frac{d\\vec{v}}{dt} = \\sum \\vec{F}_{\\text{ext}}, \\quad \\Delta E_c = W_{A \\to B}(\\sum \\vec{F})',
      },
      {
        title: 'II. Oscillateur Harmonique Amorti en Régime Libre',
        content:
          'L’équation différentielle canonique s’écrit d^2 x / dt^2 + (omega_0 / Q) dx/dt + omega_0^2 x = 0. Selon la valeur du facteur de qualité Q, on observe un régime pseudo-périodique, critique ou apériodique.',
        mathFormula: '\\ddot{x} + \\frac{\\omega_0}{Q} \\dot{x} + \\omega_0^2 x = 0, \\quad \\Delta = \\omega_0^2 \\left( \\frac{1}{4Q^2} - 1 \\right)',
      },
    ],
    exercises: [
      {
        id: 'exo-sup-phys-1',
        refCode: 'EXO-SUP-PHYS-101',
        source: 'TD SUP — Oscillateur Mécanique Amorti',
        difficultyStars: 2,
        title: 'Étude d’un mobile attaché à un ressort horizontal avec amortissement fluide',
        statement:
          'Un mobile de masse m = 200g est relié à un ressort de raideur k = 50 N/m et subit une force de frottement visqueux f = -h v. Déterminer la valeur du coefficient h_c correspondant au régime critique.',
        statementMath: [
          'm \\ddot{x} + h \\dot{x} + k x = 0 \\implies \\ddot{x} + 2\\lambda \\dot{x} + \\omega_0^2 x = 0',
          'h_c = 2 \\sqrt{k m}',
        ],
        hints: [
          'Identifiez la pulsation propre omega_0 = sqrt(k/m) et le coefficient d’amortissement 2 lambda = h/m.',
          'Le discriminant de l’équation caractéristique s’annule dans le régime critique : lambda^2 - omega_0^2 = 0.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Équation caractéristique',
            content:
              'L’équation caractéristique associée est r^2 + (h/m) r + (k/m) = 0. Son discriminant est Delta = (h/m)^2 - 4k/m.',
            math: '\\Delta = \\left(\\frac{h}{m}\\right)^2 - \\frac{4k}{m}',
          },
          {
            stepTitle: 'Étape 2 : Condition de régime critique',
            content:
              'Le régime critique correspond à Delta = 0, d’où h_c = 2 sqrt(k m). Avec m = 0.2 kg et k = 50 N/m, h_c = 2 sqrt(10) ~ 6.32 kg/s.',
            math: 'h_c = 2 \\sqrt{50 \\times 0.2} = 2 \\sqrt{10} \\approx 6.32 \\text{ N}\\cdot\\text{s}\\cdot\\text{m}^{-1}',
          },
        ],
      },
    ],
  },
  {
    id: 'si-sup-cine',
    level: 'sup',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Modélisation Cinématique & Schémas Cinématiques Normalisés',
    subTitle: 'Sciences Industrielles • CPGE 1ère Année (PTSI / PCSI / MPSI / TSI 1)',
    stream: 'SUP (PTSI / PCSI / MPSI / TSI 1)',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 2,
    summary: 'Liaisons mécaniques normalisées, degrés de liberté, torseurs cinématiques, champ des vecteurs vitesse et loi de composition des mouvements.',
    pdfInfo: {
      fileName: 'SUP_SI_Ch1_Cinematique_Liaisons_Torseurs.pdf',
      officialTitle: 'COURS CPGE 1ÈRE ANNÉE — SCIENCES INDUSTRIELLES SUP',
      epreuve: 'Chapitre 1 : Modélisation Cinématique',
      session: 'Programme Officiel SUP',
      duration: '3h30',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Liaisons Normalisées & Degrés de Liberté',
        content:
          'Une liaison mécanique entre deux solides parfaits supprime un certain nombre de degrés de liberté (de 1 à 6). On distingue les liaisons ponctuelles, linéaires, surfaciques et d’encastrement.',
        mathFormula: 'N_c + N_d = 6, \\quad N_d \\in \\{0, 1, 2, 3, 4, 5\\}',
      },
      {
        title: 'II. Torseur Cinématique et Formule de Varignon',
        content:
          'Le champ des vecteurs vitesse d’un solide indéformable est équiprojectif et se représente en tout point A par son torseur cinématique.',
        mathFormula: '\\{ \\mathcal{V}(S/R) \\} = \\begin{Bmatrix} \\vec{\\Omega}(S/R) \\\\ \\vec{V}(A \\in S/R) \\end{Bmatrix}_A, \\quad \\vec{V}(B) = \\vec{V}(A) + \\vec{\\Omega} \\wedge \\vec{AB}',
      },
    ],
    exercises: [
      {
        id: 'exo-sup-si-1',
        refCode: 'EXO-SUP-SI-101',
        source: 'TD SUP — Cinématique du Solide Indéformable',
        difficultyStars: 2,
        title: 'Torseur cinématique d’un système bielle-manivelle',
        statement:
          'Soit un mécanisme bielle-manivelle plan. La manivelle OA de longueur R tourne à vitesse angulaire omega constante autour de l’axe (O, z). Déterminer le vecteur vitesse du point A appartenant à la manivelle par rapport au bâti.',
        statementMath: [
          '\\vec{V}(A \\in 1/0) = \\vec{\\Omega}(1/0) \\wedge \\vec{OA} = \\omega \\vec{z}_0 \\wedge R \\vec{x}_1 = R \\omega \\vec{y}_1',
        ],
        hints: [
          'La liaison entre le solide 1 (manivelle) et le solide 0 (bâti) est une liaison pivot d’axe (O, z). Donc V(O in 1/0) = 0.',
          'Appliquez la relation de Varignon entre le point O et le point A.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Vitesse au centre de rotation',
            content:
              'Le point O étant sur l’axe de la liaison pivot reliant le solide 1 au bâti 0, sa vitesse est nulle : V(O in 1/0) = 0.',
            math: '\\vec{V}(O \\in 1/0) = \\vec{0}',
          },
          {
            stepTitle: 'Étape 2 : Relation de transport (Varignon)',
            content:
              'Par la relation de Varignon : V(A in 1/0) = V(O in 1/0) + Omega(1/0) ^ OA. Avec Omega = omega z_0 et OA = R x_1, on a V(A in 1/0) = R omega y_1.',
            math: '\\vec{V}(A \\in 1/0) = \\omega \\vec{z}_0 \\wedge R \\vec{x}_1 = R \\omega \\vec{y}_1',
          },
        ],
      },
    ],
  },
  {
    id: 'info-sup-algo',
    level: 'sup',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'Algorithmique Fondamentale & Récursivité en Python',
    subTitle: 'Informatique Commune • CPGE 1ère Année (Toutes Filières)',
    stream: 'SUP (MPSI / PCSI / PTSI / TSI 1)',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 2,
    summary: 'Structures de contrôle, récursivité terminale, invariants de boucle, recherche dichotomique et tris de complexité O(n log n).',
    pdfInfo: {
      fileName: 'SUP_Info_Ch1_Algorithmique_Recursivite.pdf',
      officialTitle: 'COURS CPGE 1ÈRE ANNÉE — INFORMATIQUE COMMUNE SUP',
      epreuve: 'Chapitre 1 : Algorithmes & Complexité',
      session: 'Programme Officiel SUP',
      duration: '3h30',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Invariant de Boucle et Terminaison',
        content:
          'Pour prouver la correction d’un algorithme impératif, on utilise un variant de boucle (entier strictement décroissant minoré pour la terminaison) et un invariant de boucle (propriété logique vraie avant, pendant et après pour la correction).',
        mathFormula: 'v_{k+1} < v_k \\quad \\text{et} \\quad v_k \\ge 0 \\implies \\text{Terminaison de la boucle}',
      },
      {
        title: 'II. Recherche Dichotomique et Tri Fusion',
        content:
          'La recherche dichotomique réduit la taille de recherche par deux à chaque étape, garantissant une complexité temporelle logarithmique O(log n). Le tri fusion opère par diviser pour régner en O(n log n).',
        mathFormula: 'T(n) = 2 T(n/2) + O(n) \\implies T(n) = O(n \\log n)',
      },
    ],
    exercises: [
      {
        id: 'exo-sup-info-1',
        refCode: 'EXO-SUP-INFO-101',
        source: 'TD SUP — Complexité et Algorithmes Fondamentaux',
        difficultyStars: 2,
        title: 'Preuve de terminaison et de complexité de la recherche dichotomique',
        statement:
          'On considère une liste triée L de taille n et un élément cible x. Écrire la fonction Python dichotomie(L, x) et prouver que le nombre de comparaisons est au plus ceil(log2(n)) + 1.',
        statementMath: [
          '\\text{dichotomie}(L, x) \\implies T(n) = O(\\log_2 n)',
        ],
        hints: [
          'Définissez les indices gauche et droite. La longueur de l’intervalle droite - gauche + 1 est le variant de boucle.',
          'À chaque itération, l’intervalle est divisé par 2.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Code Python canonique',
            content:
              'La fonction initialise g = 0 et d = len(L) - 1. Tant que g <= d, m = (g + d) // 2. Si L[m] == x, return m. Sinon si L[m] < x, g = m + 1, sinon d = m - 1.',
            math: 'm = \\lfloor (g + d) / 2 \\rfloor',
          },
          {
            stepTitle: 'Étape 2 : Variant et complexité',
            content:
              'Le variant entier v = d - g + 1 décroît strictement d’au moins un facteur 2 à chaque étape. Le nombre d’itérations maximales vérifie 2^k >= n, soit k = ceil(log2(n)).',
            math: 'k = \\lceil \\log_2(n) \\rceil \\implies T(n) = O(\\log n)',
          },
        ],
      },
    ],
  },
  // ==========================================================================
  // COURS DE SPÉ (2ÈME ANNÉE CPGE) : MATHS, PHYSIQUE, SI, INFO
  // ==========================================================================
  // ==============================
  // MATHÉMATIQUES — COURS 1 (SPÉ)
  // ==============================
  {
    id: 'maths-reduc',
    concoursId: 'cnc',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Réduction des Endomorphismes & Décomposition Spectrale',
    subTitle: 'Algèbre Linéaire • Concours CNC MP / PSI / TSI',
    stream: 'CNC MP / PSI / TSI',
    durationEstimate: '4h 30 de travail',
    difficultyStars: 3,
    summary: 'Polynômes caractéristiques et minimaux, lemme des noyaux, critères de diagonalisabilité et projecteurs spectraux.',
    pdfInfo: {
      fileName: 'CNC_MP_2022_Reduction_Endomorphismes.pdf',
      officialTitle: 'CONCOURS NATIONAL COMMUN (CNC) — FILIÈRE MP & PSI',
      epreuve: 'Épreuve de Mathématiques I',
      session: 'Session 2022',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Sous-espaces caractéristiques et polynômes annulateurs',
        content:
          'Soit E un espace vectoriel de dimension finie n >= 1 sur le corps K (R ou C), et u dans L(E). L’ensemble des polynômes annulateurs de u est un idéal non nul de K[X], engendré par un unique polynôme unitaire noté pi_u, appelé polynôme minimal de u.',
        mathFormula: '\\pi_u(X) = \\min \\{ P \\in K[X] \\text{ unitaire } : P(u) = 0_{\\mathcal{L}(E)} \\}',
        theorems: [
          {
            title: 'Théorème Fondamental (Lemme de décomposition des noyaux)',
            content:
              'Soient P_1, P_2, ..., P_k des polynômes de K[X] deux à deux premiers entre eux, et P = P_1 * P_2 * ... * P_k. Alors le noyau de P(u) est somme directe des noyaux des P_i(u) :',
            math: '\\ker\\big(P(u)\\big) = \\bigoplus_{i=1}^k \\ker\\big(P_i(u)\\big)',
          },
          {
            title: 'Caractérisation Spectrale',
            content:
              'De plus, pour chaque indice i, la projection sur ker(P_i(u)) parallèlement aux autres composantes est un polynôme en u.',
            math: 'p_i = Q_i(u) \\in \\mathbb{K}[u], \\quad \\sum_{i=1}^k p_i = \\text{id}_E',
          },
        ],
        trap: {
          title: 'Piège Classique du Concours National Commun (CNC)',
          content:
            'Attention à ne jamais confondre « polynôme caractéristique scindé » et « diagonalisable ». Une matrice unipotente non triviale a son polynôme caractéristique scindé sur R, mais n’est pas diagonalisable car la multiplicité géométrique est strictement inférieure à la multiplicité algébrique.',
          math: 'M = \\begin{pmatrix} 1 & 1 \\\\ 0 & 1 \\end{pmatrix} \\implies \\chi_M(X) = (X - 1)^2, \\quad \\dim\\ker(M - I_2) = 1 < 2',
        },
      },
      {
        title: 'II. Critères fondamentaux de diagonalisabilité',
        content:
          'Pour un endomorphisme u dans L(E), les conditions suivantes sont rigoureusement équivalentes :',
        theorems: [
          {
            title: 'Critère par le polynôme minimal',
            content:
              'u est diagonalisable sur K si et seulement si son polynôme minimal pi_u(X) est scindé à racines simples sur K.',
            math: 'u \\in \\mathcal{D}(E) \\iff \\pi_u(X) = \\prod_{i=1}^p (X - \\lambda_i), \\quad \\lambda_i \\text{ deux à deux distincts}',
          },
          {
            title: 'Critère par les multiplicités géométriques',
            content:
              'u est diagonalisable ssi chi_u est scindé sur K et pour toute valeur propre lambda, la multiplicité algébrique m_lambda égale la dimension du sous-espace propre associé.',
            math: '\\forall \\lambda \\in \\text{Sp}(u), \\quad \\dim\\ker(u - \\lambda \\text{id}_E) = m_\\lambda',
          },
        ],
      },
    ],
    exercises: [
      {
        id: 'exo-math-1',
        refCode: 'EXO-MP-MATH-204',
        source: 'Extrait CNC MP 2022 — Mathématiques I',
        difficultyStars: 3,
        title: 'Décomposition spectrale et diagonalisabilité d’un projecteur généralisé',
        statement:
          'Soit E un C-espace vectoriel de dimension finie n >= 1 et u dans L(E). On suppose que le polynôme P(X) = (X - 1)(X - 2)(X - 3) annule l’endomorphisme u.',
        statementMath: [
          'P(u) = (u - \\text{id}_E) \\circ (u - 2\\text{id}_E) \\circ (u - 3\\text{id}_E) = 0_{\\mathcal{L}(E)}',
          'E = \\ker(u - \\text{id}_E) \\oplus \\ker(u - 2\\text{id}_E) \\oplus \\ker(u - 3\\text{id}_E)',
        ],
        hints: [
          'Examinez la nature des racines du polynôme annulateur P(X) dans le corps C (sont-elles réelles ? simples ?).',
          'Appliquez le lemme de décomposition des noyaux aux polynômes P_1 = X - 1, P_2 = X - 2 et P_3 = X - 3 deux à deux premiers entre eux.',
          'Concluez sur la diagonalisabilité de u en reliant la somme des dimensions des sous-espaces propres à dim(E).',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Racines du polynôme annulateur',
            content:
              'Le polynôme P(X) = (X-1)(X-2)(X-3) est un polynôme annulateur de u. Ses racines sont {1, 2, 3}, toutes de multiplicité 1 dans C (et dans R). Par conséquent, P(X) est scindé à racines simples sur R.',
            math: '\\text{Racines}(P) = \\{1, 2, 3\\} \\subset \\mathbb{R}, \\quad \\mu_k = 1',
          },
          {
            stepTitle: 'Étape 2 : Application du Lemme des Noyaux',
            content:
              'Les polynômes (X - 1), (X - 2) et (X - 3) sont deux à deux premiers entre eux car leurs racines sont distinctes. D’après le théorème de décomposition des noyaux (lemme des noyaux) :',
            math: '\\ker(P(u)) = \\ker(u - \\text{id}_E) \\oplus \\ker(u - 2\\text{id}_E) \\oplus \\ker(u - 3\\text{id}_E)',
          },
          {
            stepTitle: 'Étape 3 : Conclusion sur la somme directe et la diagonalisabilité',
            content:
              'Comme P(u) = 0, ker(P(u)) = E. Ainsi, l’espace E est somme directe des sous-espaces propres associés aux valeurs propres lambda in {1, 2, 3}. L’endomorphisme u est donc diagonalisable.',
            math: 'E = \\bigoplus_{\\lambda \\in \\text{Sp}(u)} E_\\lambda(u) \\implies u \\in \\mathcal{D}(E)',
          },
        ],
      },
      {
        id: 'exo-math-2',
        refCode: 'EXO-PSI-MATH-118',
        source: 'Extrait CNC PSI 2021 — Mathématiques II',
        difficultyStars: 4,
        title: 'Co-diagonalisation simultanée d’une famille d’endomorphismes commutants',
        statement:
          'Soient u et v deux endomorphismes diagonalisables d’un K-espace vectoriel E de dimension finie n. On suppose que u et v commutent, c’est-à-dire que u o v = v o u. Démontrer qu’il existe une base commune de diagonalisation.',
        statementMath: [
          'u \\circ v = v \\circ u, \\quad u \\in \\mathcal{D}(E), \\; v \\in \\mathcal{D}(E)',
          '\\exists \\mathcal{B} \\text{ base de } E \\; / \\; \\text{Mat}_{\\mathcal{B}}(u) \\text{ et } \\text{Mat}_{\\mathcal{B}}(v) \\text{ sont diagonales}',
        ],
        hints: [
          'Montrez d’abord que chaque sous-espace propre E_lambda(u) de u est stable par v.',
          'Considérez la restriction v|_{E_lambda(u)} et justifiez qu’elle reste diagonalisable.',
          'Recollez les bases de diagonalisation des sous-espaces stables pour former une base globale de E.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Stabilité des sous-espaces propres',
            content:
              'Soit x in E_lambda(u), on a u(v(x)) = (u o v)(x) = (v o u)(x) = v(lambda x) = lambda v(x). Donc v(x) in E_lambda(u). Le sous-espace propre E_lambda(u) est stable par v.',
            math: '\\forall \\lambda \\in \\text{Sp}(u), \\quad v\\big(E_\\lambda(u)\\big) \\subseteq E_\\lambda(u)',
          },
          {
            stepTitle: 'Étape 2 : Diagonalisabilité des endomorphismes induits',
            content:
              'Puisque v est diagonalisable, il admet un polynôme annulateur Q scindé à racines simples. Ce même Q annule l’endomorphisme induit v_lambda, qui est donc diagonalisable.',
            math: 'Q(v) = 0 \\implies Q(v_{|E_\\lambda(u)}) = 0 \\implies v_{|E_\\lambda(u)} \\text{ diagonalisable}',
          },
          {
            stepTitle: 'Étape 3 : Concaténation de la base adaptée',
            content:
              'Pour chaque lambda, il existe une base B_lambda de E_lambda(u) formée de vecteurs propres de v. La réunion de ces bases forme une base de E formée de vecteurs propres communs à u et v.',
          },
        ],
      },
      {
        id: 'exo-math-3',
        refCode: 'EXO-TSI-MATH-092',
        source: 'Extrait CNC TSI 2023 — Épreuve Commune',
        difficultyStars: 2,
        title: 'Caractérisation par les multiplicités géométriques et algébriques',
        statement:
          'Soit M une matrice carrée d’ordre 3 dont le polynôme caractéristique est chi_M(X) = (X - 2)^2 (X + 1). Donner une condition nécessaire et suffisante portant sur le rang de (M - 2 I_3) pour que M soit diagonalisable.',
        statementMath: [
          '\\chi_M(X) = (X - 2)^2(X + 1)',
          'M \\in \\mathcal{M}_3(\\mathbb{R}) \\text{ est diagonalisable } \\iff \\dim \\ker(M - 2I_3) = 2',
        ],
        hints: [
          'Rappelez la condition de diagonalisabilité : la dimension de chaque sous-espace propre doit être égale à la multiplicité algébrique.',
          'Utilisez le théorème du rang pour lier dim ker(M - 2 I_3) et rg(M - 2 I_3).',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Analyse des multiplicités algébriques',
            content:
              'La valeur propre 2 a pour multiplicité algébrique m_2 = 2. La valeur propre -1 a pour multiplicité m_{-1} = 1 (donc son sous-espace propre est toujours de dimension 1).',
          },
          {
            stepTitle: 'Étape 2 : Condition sur le rang',
            content:
              'M est diagonalisable ssi dim ker(M - 2 I_3) = 2. Par le théorème du rang : rg(M - 2 I_3) = 3 - dim ker(M - 2 I_3) = 3 - 2 = 1.',
            math: 'M \\in \\mathcal{D}_3(\\mathbb{R}) \\iff \\text{rg}(M - 2I_3) = 1',
          },
        ],
      },
    ],
  },

  // ==============================
  // MATHÉMATIQUES — COURS 2
  // ==============================
  {
    id: 'maths-series',
    concoursId: 'cnc',
    subjectId: 'maths',
    chapterNumber: 2,
    title: 'Séries Entières, Rayon de Convergence & Séries de Fourier',
    subTitle: 'Analyse Réelle et Complexe • CNC MP / PSI',
    stream: 'CNC MP / PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 3,
    summary: 'Règle de d’Alembert, lemme d’Abel, développement en série entière et formule de Parseval sur les polynômes trigonométriques.',
    pdfInfo: {
      fileName: 'CNC_MP_2023_Series_Entieres_Fourier.pdf',
      officialTitle: 'CONCOURS NATIONAL COMMUN — FILIÈRE MP',
      epreuve: 'Épreuve de Mathématiques II',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Rayon de convergence et lemme d’Abel',
        content:
          'Pour toute série entière sum a_n z^n, il existe un unique R dans [0, +inf] tel que la série converge absolument pour |z| < R et diverge grossièrement pour |z| > R.',
        mathFormula: 'R = \\sup \\{ r \\ge 0 \\; : \\; (|a_n| r^n)_{n \\in \\mathbb{N}} \\text{ est bornée} \\}',
        theorems: [
          {
            title: 'Lemme d’Abel Fondamental',
            content:
              'S’il existe z_0 != 0 tel que la suite (|a_n| |z_0|^n) soit bornée, alors pour tout z tel que |z| < |z_0|, la série sum a_n z^n converge absolument.',
            math: '|z| < |z_0| \\implies \\sum_{n=0}^{+\\infty} a_n z^n \\text{ converge absolument}',
          },
        ],
      },
      {
        title: 'II. Séries de Fourier et Identité de Parseval',
        content:
          'Pour une fonction 2pi-périodique continue par morceaux sur R, les coefficients de Fourier complexes c_n(f) satisfont l’égalité d’énergie de Parseval.',
        mathFormula: '\\frac{1}{2\\pi} \\int_0^{2\\pi} |f(t)|^2 \\, dt = \\sum_{n=-\\infty}^{+\\infty} |c_n(f)|^2',
      },
    ],
    exercises: [
      {
        id: 'exo-series-1',
        refCode: 'EXO-MP-MATH-310',
        source: 'Extrait CNC MP 2023 — Mathématiques II',
        difficultyStars: 3,
        title: 'Calcul du rayon de convergence et de la somme d’une série lacunaire',
        statement:
          'Déterminer le rayon de convergence R de la série entière sum_{n=1}^{+inf} (n^2 / 2^n) * x^{2n}, puis expliciter sa somme pour x dans ]-R, R[.',
        statementMath: ['S(x) = \\sum_{n=1}^{+\\infty} \\frac{n^2}{2^n} x^{2n}'],
        hints: [
          'Posez le changement de variable u = x^2 / 2 pour vous ramener à une série entière usuelle sum n^2 u^n.',
          'Exprimez sum n^2 u^n à l’aide des dérivées successives de la série géométrique sum u^n.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Rayon de convergence',
            content:
              'Par la règle de d’Alembert sur la variable u = x^2/2, le rayon par rapport à u est R_u = 1. Donc x^2/2 < 1 <=> |x| < sqrt(2). Le rayon est R = sqrt(2).',
            math: 'R = \\sqrt{2}',
          },
        ],
      },
    ],
  },

  // ==============================
  // PHYSIQUE & CHIMIE — COURS 1
  // ==============================
  {
    id: 'phys-maxwell',
    concoursId: 'cnc',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Électromagnétisme : Équations de Maxwell & Propagation d’Ondes',
    subTitle: 'Électrodynamique Fondamentale • CNC MP / PSI',
    stream: 'CNC MP / PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 4,
    summary: 'Les 4 équations de Maxwell locales, l’équation de d’Alembert, le vecteur de Poynting et la réflexion des ondes planes sur les conducteurs.',
    pdfInfo: {
      fileName: 'CNC_PSI_2023_Electromagnetisme_Maxwell.pdf',
      officialTitle: 'CONCOURS NATIONAL COMMUN — FILIÈRE PSI & MP',
      epreuve: 'Épreuve de Physique I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Les 4 Équations de Maxwell locales',
        content:
          'Dans un milieu de permittivité epsilon_0 et perméabilité mu_0, les champs vectoriels E et B obéissent aux 4 équations locales fondamentales de Maxwell :',
        theorems: [
          {
            title: 'Maxwell-Gauss & Maxwell-Thomson',
            content: 'Flux du champ électrique et conservation du flux magnétique :',
            math: '\\vec{\\nabla} \\cdot \\vec{E} = \\frac{\\rho}{\\varepsilon_0}, \\qquad \\vec{\\nabla} \\cdot \\vec{B} = 0',
          },
          {
            title: 'Maxwell-Faraday & Maxwell-Ampère',
            content: 'Induction électromagnétique et terme de courant de déplacement de Maxwell :',
            math: '\\vec{\\nabla} \\wedge \\vec{E} = -\\frac{\\partial \\vec{B}}{\\partial t}, \\qquad \\vec{\\nabla} \\wedge \\vec{B} = \\mu_0 \\vec{j} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\vec{E}}{\\partial t}',
          },
        ],
        trap: {
          title: 'Piège Fréquent du Concours CNC en Physique',
          content:
            'Dans le vide (rho = 0 et j = 0), ne pas oublier que l’application du rotationnel à Maxwell-Faraday combinée à la formule du double produit vectoriel conduit directement à l’équation de d’Alembert.',
          math: '\\Delta \\vec{E} - \\frac{1}{c^2} \\frac{\\partial^2 \\vec{E}}{\\partial t^2} = \\vec{0}, \\quad c = \\frac{1}{\\sqrt{\\varepsilon_0 \\mu_0}}',
        },
      },
    ],
    exercises: [
      {
        id: 'exo-phys-1',
        refCode: 'EXO-PSI-PHYS-101',
        source: 'Extrait CNC PSI 2023 — Physique I',
        difficultyStars: 3,
        title: 'Structure d’une Onde Plane Progressive Monochromatique (OPPM)',
        statement:
          'Une OPPM de pulsation omega et de vecteur d’onde k = k u_z se propage dans le vide selon l’axe (Oz). Le champ électrique est polarisé rectilignement selon (Ox) : E(z,t) = E_0 cos(omega t - k z) u_x. Déterminer l’expression du champ magnétique B(z,t) et le vecteur de Poynting moyen.',
        hints: [
          'Utilisez la relation de structure issue de l’équation de Maxwell-Faraday : B = (k ^ E) / omega.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Calcul du champ magnétique associé',
            content:
              'Dans une OPPM dans le vide, B est orthogonal à E et à la direction de propagation k. On a B(z,t) = (E_0 / c) cos(omega t - k z) u_y.',
            math: '\\vec{B}(z,t) = \\frac{E_0}{c} \\cos(\\omega t - k z) \\, \\vec{u}_y',
          },
        ],
      },
    ],
  },

  // ==============================
  // SCIENCES INDUSTRIELLES (SI) — COURS 1
  // ==============================
  {
    id: 'si-slci',
    concoursId: 'cnc',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Systèmes Asservis Linéaires Continus (SLCI) & Correction',
    subTitle: 'Automatique & Modélisation • CNC PSI / TSI',
    stream: 'CNC PSI / TSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 3,
    summary: 'Transformée de Laplace, fonction de transfert en boucle ouverte et fermée, marges de stabilité (phase et gain) et réglage des correcteurs PI/PID.',
    pdfInfo: {
      fileName: 'CNC_PSI_2022_SI_SLCI_Correcteurs.pdf',
      officialTitle: 'CONCOURS NATIONAL COMMUN — FILIÈRE PSI & TSI',
      epreuve: 'Épreuve de Sciences Industrielles',
      session: 'Session 2022',
      duration: '4 heures',
      totalPages: 3,
    },
    theorySections: [
      {
        title: 'I. Fonction de Transfert en Boucle Fermée & Critères de Stabilité',
        content:
          'Pour un système asservi à retour unitaire de chaîne directe C(p)*G(p), la fonction de transfert en boucle fermée H_BF(p) détermine la stabilité et la rapidité du système.',
        mathFormula: 'H_{BF}(p) = \\frac{C(p) G(p)}{1 + C(p) G(p)}',
      },
    ],
    exercises: [
      {
        id: 'exo-si-1',
        refCode: 'EXO-PSI-SI-204',
        source: 'Extrait CNC PSI 2022 — Sciences Industrielles',
        difficultyStars: 3,
        title: 'Dimensionnement d’un correcteur PI pour axe numérique',
        statement:
          'Soit un procédé de transfert G(p) = 4 / (1 + 0.2 p). On insère en amont un correcteur C(p) = K_p (1 + T_i p) / (T_i p). Régler T_i par compensation de pôle et déterminer K_p pour obtenir une marge de phase de 45°.',
        hints: [
          'La méthode de compensation de pôle consiste à poser T_i = 0.2 s pour annuler le pôle dominant.',
        ],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Compensation de pôle',
            content:
              'En posant T_i = 0.2 s, le facteur (1 + T_i p) au numérateur compense exactement le pôle (1 + 0.2 p).',
          },
        ],
      },
    ],
  },

  // ==============================
  // INFORMATIQUE & ALGO — COURS 1
  // ==============================
  {
    id: 'info-graphes',
    concoursId: 'cnc',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'Algorithmes de Graphes & Recherche de Plus Courts Chemins',
    subTitle: 'Algorithmique & Structures • CNC MP / PSI / TSI',
    stream: 'CNC MP / PSI / TSI',
    durationEstimate: '3h 00 de travail',
    difficultyStars: 3,
    summary: 'Représentations mémoires (matrices et listes d’adjacence), parcours BFS/DFS, algorithme de Dijkstra avec file de priorité et complexité.',
    pdfInfo: {
      fileName: 'CNC_2023_Info_Commune_Graphes.pdf',
      officialTitle: 'CONCOURS NATIONAL COMMUN — TOUTES FILIÈRES',
      epreuve: 'Épreuve Commune d’Informatique',
      session: 'Session 2023',
      duration: '3 heures',
      totalPages: 3,
    },
    theorySections: [
      {
        title: 'I. Représentation et Parcours de Graphes',
        content:
          'Un graphe G = (V, E) peut être stocké sous forme de matrice d’adjacence (coût mémoire O(|V|^2)) ou de listes d’adjacence (coût mémoire O(|V| + |E|)).',
        mathFormula: 'G = (V, E), \\quad |V| = n, \\; |E| = m',
      },
    ],
    exercises: [
      {
        id: 'exo-info-1',
        refCode: 'EXO-COMMUN-INFO-105',
        source: 'Extrait CNC 2023 — Épreuve Commune d’Informatique',
        difficultyStars: 2,
        title: 'Parcours en Largeur (BFS) et Plus Court Chemin en nombre d’arêtes',
        statement:
          'Écrire une fonction Python bfs_distances(adj, s) qui prend en paramètre un dictionnaire d’adjacence et un sommet source s, et renvoie un dictionnaire associant à chaque sommet accessible sa distance minimale en nombre d’arêtes par rapport à s.',
        hints: ['Utilisez la structure de file First-In First-Out (collections.deque).'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Implémentation',
            content: 'Initialisation de la file et exploration des voisins.',
          },
        ],
      },
    ],
  },

  // ==========================================================================
  // CONCOURS COMMUN MINES-PONTS (MINES)
  // ==========================================================================
  {
    id: 'mines-maths-prehilb',
    concoursId: 'mines',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Espaces Préhilbertiens Réels & Endomorphismes Symétriques',
    subTitle: 'Algèbre Bilinéaire & Géométrie • Mines-Ponts MP / PSI',
    stream: 'Mines-Ponts MP / PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 4,
    summary: 'Produit scalaire, procédé d’orthonormalisation de Gram-Schmidt, théorème spectral, matrices symétriques définies positives et inégalité de Cauchy-Schwarz.',
    pdfInfo: {
      fileName: 'Mines_Ponts_2023_Maths_1_MP.pdf',
      officialTitle: 'CONCOURS COMMUN MINES-PONTS — FILIÈRE MP',
      epreuve: 'Épreuve de Mathématiques I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Produit scalaire et Théorème Spectral',
        content:
          'Soit E un espace euclidien de dimension n. Tout endomorphisme symétrique u de E est diagonalisable dans une base orthonormée de vecteurs propres.',
        mathFormula: '\forall x, y \in E, \quad \langle u(x), y \rangle = \langle x, u(y) \rangle \implies \exists \mathcal{B}_{\text{bon}}, \; [u]_{\mathcal{B}} = \text{diag}(\lambda_1, \dots, \lambda_n)',
      },
    ],
    exercises: [
      {
        id: 'exo-mines-maths-1',
        refCode: 'EXO-MINES-MATHS-2023',
        source: 'Mines-Ponts MP 2023 — Problème I',
        difficultyStars: 4,
        title: 'Racine carrée d’une matrice symétrique positive',
        statement:
          'Soit A dans S_n^+(R). Montrer qu’il existe une unique matrice R dans S_n^+(R) telle que R^2 = A. Étudier la continuité de l’application A -> R.',
        hints: ['Diagonalisez A dans une base orthonormée et utilisez l’unicité des valeurs propres positives.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Existence',
            content: 'A = P D P^T avec D = diag(lambda_i >= 0). On pose R = P diag(sqrt(lambda_i)) P^T.',
          },
        ],
      },
    ],
  },
  {
    id: 'mines-phys-thermo',
    concoursId: 'mines',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Thermodynamique des Systèmes Ouverts & Transferts Thermiques',
    subTitle: 'Physique Macroscopique • Concours Commun Mines-Ponts',
    stream: 'Mines-Ponts MP / PSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 4,
    summary: 'Bilans de masse, d’énergie et d’entropie en écoulement stationnaire, enthalpie totale, tuyères et premier principe industriel.',
    pdfInfo: {
      fileName: 'Mines_Ponts_2023_Physique_1.pdf',
      officialTitle: 'CONCOURS COMMUN MINES-PONTS — PHYSIQUE I',
      epreuve: 'Épreuve de Physique I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 5,
    },
    theorySections: [
      {
        title: 'I. Premier Principe Industriel en Régime Stationnaire',
        content:
          'Pour un système ouvert traversé par un débit massique D_m, la variation d’enthalpie totale est égale à la somme de la puissance utile et thermique échangées.',
        mathFormula: '\Delta h_t = w_u + q, \quad h_t = h + \frac{1}{2}v^2 + gz',
      },
    ],
    exercises: [
      {
        id: 'exo-mines-phys-1',
        refCode: 'EXO-MINES-PHYS-2023',
        source: 'Mines-Ponts 2023 — Écoulement dans une tuyère supersonique',
        difficultyStars: 3,
        title: 'Rendement isentropique d’une turbine à gaz',
        statement:
          'Déterminer le travail massique utile fourni par une turbine à gaz adiabatique fonctionnant en régime permanent entre la pression P_1 = 12 bar et P_2 = 1 bar.',
        hints: ['Utilisez la relation de Laplace pour une détente isentropique d’un gaz parfait.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Bilan Enthalpique',
            content: 'w_u = c_p (T_2 - T_1) avec T_2 / T_1 = (P_2 / P_1)^{(gamma-1)/gamma}.',
          },
        ],
      },
    ],
  },
  {
    id: 'mines-si-torseurs',
    concoursId: 'mines',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Cinématique 3D & Torseurs d’Action Mécanique',
    subTitle: 'Sciences de l’Ingénieur • Concours Commun Mines-Ponts PSI',
    stream: 'Mines-Ponts PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 4,
    summary: 'Champ des vecteurs vitesse, formule de dérivation vectorielle, torseur cinématique, torseur d’action mécanique et liaison équivalente.',
    pdfInfo: {
      fileName: 'Mines_Ponts_2023_SI_PSI.pdf',
      officialTitle: 'CONCOURS COMMUN MINES-PONTS — FILIÈRE PSI',
      epreuve: 'Sciences Industrielles de l’Ingénieur',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 6,
    },
    theorySections: [
      {
        title: 'I. Champ des Vecteurs Vitesse (Relation de Varignon)',
        content:
          'Le champ des vitesses d’un solide indéformable S par rapport à un repère R est un torseur de résultante Omega(S/R).',
        mathFormula: '\vec{V}(B \in S/R) = \vec{V}(A \in S/R) + \vec{\Omega}(S/R) \wedge \vec{AB}',
      },
    ],
    exercises: [
      {
        id: 'exo-mines-si-1',
        refCode: 'EXO-MINES-SI-2023',
        source: 'Mines-Ponts PSI 2023 — Robot Sphérique Parallèle',
        difficultyStars: 4,
        title: 'Détermination du torseur cinématique d’un mécanisme spatial',
        statement:
          'Exprimer la vitesse du centre de l’effecteur par composition des vitesses au point d’attache du bras articulé.',
        hints: ['Appliquez la formule de composition des vitesses V(M en 2/0) = V(M en 2/1) + V(M en 1/0).'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Torseur cinématique',
            content: 'Dérivation des vecteurs positions dans les repères mobiles.',
          },
        ],
      },
    ],
  },
  {
    id: 'mines-info-dyn',
    concoursId: 'mines',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'Programmation Dynamique & Flots Maximaux',
    subTitle: 'Informatique Théorique • Concours Commun Mines-Ponts',
    stream: 'Mines-Ponts MP / PSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 4,
    summary: 'Sous-structure optimale, chevauchement des sous-problèmes, algorithme de Ford-Fulkerson, coupe minimale et applications aux réseaux.',
    pdfInfo: {
      fileName: 'Mines_Ponts_2023_Info_Commune.pdf',
      officialTitle: 'CONCOURS COMMUN MINES-PONTS — INFORMATIQUE',
      epreuve: 'Épreuve Commune d’Informatique',
      session: 'Session 2023',
      duration: '3 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Principe de Bellman et Sous-structure Optimale',
        content:
          'Une solution optimale à un problème contient en elle-même des solutions optimales aux sous-problèmes correspondants.',
        mathFormula: 'OPT(i, w) = \max(OPT(i-1, w), \; v_i + OPT(i-1, w - w_i))',
      },
    ],
    exercises: [
      {
        id: 'exo-mines-info-1',
        refCode: 'EXO-MINES-INFO-2023',
        source: 'Mines-Ponts 2023 — Algorithme de Flot & Couplage Maximum',
        difficultyStars: 4,
        title: 'Résolution du Problème du Sac à Dos par Tabulation',
        statement:
          'Écrire une fonction Python knapsack(valeurs, poids, W) renvoyant la valeur maximale et la liste des objets sélectionnés en complexité O(n W).',
        hints: ['Créez une matrice de taille (n+1) x (W+1) initialisée à 0.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Remplissage',
            content: 'Double boucle for i in range(1, n+1) et for w in range(W+1).',
          },
        ],
      },
    ],
  },

  // ==========================================================================
  // CONCOURS CENTRALE-SUPÉLEC (CENTRALE)
  // ==========================================================================
  {
    id: 'centrale-maths-fourier',
    concoursId: 'centrale',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Séries de Fourier & Projections Orthogonales',
    subTitle: 'Analyse Harmonique & Espaces L2 • Concours Centrale MP / PSI',
    stream: 'Centrale MP / PSI',
    durationEstimate: '4h 30 de travail',
    difficultyStars: 4,
    summary: 'Coefficients trigonométriques et exponentiels de Fourier, théorème de Dirichlet, théorème de Parseval, inégalité de Bessel et applications aux sommes de séries.',
    pdfInfo: {
      fileName: 'Centrale_2023_Maths_1_MP.pdf',
      officialTitle: 'CONCOURS CENTRALE-SUPÉLEC — FILIÈRE MP',
      epreuve: 'Épreuve de Mathématiques I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Égalité de Parseval et Convergence Quadratique',
        content:
          'Pour toute fonction f continue par morceaux et 2pi-périodique, la série de Fourier converge en moyenne quadratique vers f.',
        mathFormula: '\frac{1}{2\pi} \int_0^{2\pi} |f(t)|^2 \, dt = \sum_{n=-\infty}^{+\infty} |c_n(f)|^2 = a_0^2 + \frac{1}{2} \sum_{n=1}^\infty (a_n^2 + b_n^2)',
      },
    ],
    exercises: [
      {
        id: 'exo-centrale-maths-1',
        refCode: 'EXO-CENTRALE-MATHS-2023',
        source: 'Centrale MP 2023 — Calculs des sommes zeta(2) et zeta(4)',
        difficultyStars: 3,
        title: 'Développement en série de Fourier de l’onde triangulaire',
        statement:
          'Soit f la fonction 2pi-périodique paire définie sur [0, pi] par f(x) = x. Calculer ses coefficients de Fourier et en déduire la somme sum_{n=1}^infty 1/(2n-1)^2.',
        hints: ['f étant paire, tous les coefficients b_n sont nuls. Intégrez par parties pour a_n.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Coefficients',
            content: 'a_0 = pi/2 et a_n = 2/(pi n^2) [(-1)^n - 1].',
          },
        ],
      },
    ],
  },
  {
    id: 'centrale-phys-ondes',
    concoursId: 'centrale',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Optique Ondulatoire & Interférences à Deux Ondes',
    subTitle: 'Optique Physique • Concours Centrale-Supélec MP / PSI',
    stream: 'Centrale MP / PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 3,
    summary: 'Cohérence spatiale et temporelle, formule de Fresnel, fentes d’Young, coin d’air, anneaux de Newton et contraste des franges.',
    pdfInfo: {
      fileName: 'Centrale_2023_Physique_1.pdf',
      officialTitle: 'CONCOURS CENTRALE-SUPÉLEC — PHYSIQUE I',
      epreuve: 'Épreuve de Physique I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 5,
    },
    theorySections: [
      {
        title: 'I. Formule des Interférences de Fresnel',
        content:
          'La superposition de deux ondes monochromatiques cohérentes de même pulsation donne un éclairement fonction du déphasage delta.',
        mathFormula: 'I(M) = I_1 + I_2 + 2 \sqrt{I_1 I_2} \cos(\Delta\phi(M)), \quad \Delta\phi(M) = \frac{2\pi}{\lambda_0} \delta(M)',
      },
    ],
    exercises: [
      {
        id: 'exo-centrale-phys-1',
        refCode: 'EXO-CENTRALE-PHYS-2023',
        source: 'Centrale 2023 — Interféromètre de Michelson',
        difficultyStars: 3,
        title: 'Mesure de l’écart de longueur d’onde du doublet du Sodium',
        statement:
          'Expliquer le phénomène de brouillage des franges obtenu dans un Michelson éclairé par une lampe au sodium (lambda_1 = 589.0 nm, lambda_2 = 589.6 nm).',
        hints: ['Le brouillage apparaît lorsque les franges brillantes de lambda_1 coïncident avec les franges sombres de lambda_2.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Condition de brouillage',
            content: "delta = (2k+1) lambda_1 / 2 = k' lambda_2, d’où delta_brouillage = lambda^2 / (2 Delta lambda).",
          },
        ],
      },
    ],
  },
  {
    id: 'centrale-si-bode',
    concoursId: 'centrale',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Modélisation Multiphysique & Critères de Routh/Nyquist',
    subTitle: 'Automatique & Systèmes • Concours Centrale-Supélec PSI',
    stream: 'Centrale PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 4,
    summary: 'Fonctions de transfert en boucle fermée, critère algébrique de Routh, marges de gain et de phase sur diagrammes de Bode et Black, correcteurs PID.',
    pdfInfo: {
      fileName: 'Centrale_2023_SI_PSI.pdf',
      officialTitle: 'CONCOURS CENTRALE-SUPÉLEC — FILIÈRE PSI',
      epreuve: 'Sciences Industrielles',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 6,
    },
    theorySections: [
      {
        title: 'I. Stabilité en Boucle Fermée (Critère du Revers)',
        content:
          'Un système asservi à retour unitaire est stable en boucle fermée si le lieu de Nyquist de sa FTBO laisse le point critique (-1, 0) à sa gauche en parcourant les pulsations croissantes.',
        mathFormula: 'H_{BF}(p) = \frac{FTBO(p)}{1 + FTBO(p)}, \quad 1 + FTBO(p) = 0',
      },
    ],
    exercises: [
      {
        id: 'exo-centrale-si-1',
        refCode: 'EXO-CENTRALE-SI-2023',
        source: 'Centrale PSI 2023 — Exosquelette d’assistance motrice',
        difficultyStars: 3,
        title: 'Dimensionnement d’un correcteur à avance de phase',
        statement:
          'Régler les paramètres a et T du correcteur C(p) = (1 + a T p)/(1 + T p) avec a > 1 pour obtenir une marge de phase de 45° à la pulsation de coupure omega_c = 30 rad/s.',
        hints: ['L’avance de phase maximale phi_max = arcsin((a-1)/(a+1)) est atteinte à omega_m = 1/(T sqrt(a)).'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Calcul de a',
            content: 'On choisit phi_max = 45° - M_phi_initiale, puis T = 1 / (omega_c sqrt(a)).',
          },
        ],
      },
    ],
  },
  {
    id: 'centrale-info-arbres',
    concoursId: 'centrale',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'Arbres Binaires de Recherche & Algorithmes Gloutons',
    subTitle: 'Structures de Données • Concours Centrale-Supélec',
    stream: 'Centrale MP / PSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 3,
    summary: 'Définition récursive des ABR, algorithmes d’insertion et de suppression, rotation AVL, équilibrage, codage optimal de Huffman et algorithmes gloutons.',
    pdfInfo: {
      fileName: 'Centrale_2023_Informatique.pdf',
      officialTitle: 'CONCOURS CENTRALE-SUPÉLEC — INFORMATIQUE',
      epreuve: 'Épreuve Commune d’Informatique',
      session: 'Session 2023',
      duration: '3 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Propriété d’Arbre Binaire de Recherche (ABR)',
        content:
          'Pour tout nœud x, les clés du sous-arbre gauche sont <= cle(x), et les clés du sous-arbre droit sont >= cle(x). Le parcours infixe donne un ordre croissant.',
        mathFormula: '\forall y \in SousArbreGauche(x), \; cle(y) \le cle(x) \le cle(z), \; \forall z \in SousArbreDroit(x)',
      },
    ],
    exercises: [
      {
        id: 'exo-centrale-info-1',
        refCode: 'EXO-CENTRALE-INFO-2023',
        source: 'Centrale 2023 — Compression de Texte & Codage de Huffman',
        difficultyStars: 3,
        title: 'Construction de l’Arbre de Huffman',
        statement:
          'Écrire une fonction Python huffman_tree(frequences) utilisant une file de priorité heapq pour construire l’arbre binaire de compression optimale.',
        hints: ['Extrayez à chaque étape les deux nœuds de plus faible fréquence et créez leur nœud parent.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Fusion',
            content: 'while len(heap) > 1: n1 = heappop(heap); n2 = heappop(heap); heappush(heap, Node(n1, n2)).',
          },
        ],
      },
    ],
  },

  // ==========================================================================
  // CONCOURS COMMUNS INP (CCINP / CCP)
  // ==========================================================================
  {
    id: 'ccinp-maths-diag',
    concoursId: 'ccinp',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Diagonalisation & Trigonalisation Matricielle',
    subTitle: 'Algèbre Linéaire • Concours Communs INP (CCINP) MP / PSI',
    stream: 'CCINP MP / PSI',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 3,
    summary: 'Polynôme caractéristique, recherche des sous-espaces propres, condition nécessaire et suffisante de diagonalisation, trigonalisation et théorème de Cayley-Hamilton.',
    pdfInfo: {
      fileName: 'CCINP_2023_Maths_1_MP.pdf',
      officialTitle: 'CONCOURS COMMUNS INP (CCINP) — FILIÈRE MP',
      epreuve: 'Mathématiques I',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Critère Fondamental de Diagonalisation',
        content:
          'Une matrice A dans M_n(K) est diagonalisable si et seulement si son polynôme caractéristique est scindé sur K et pour toute valeur propre lambda, la multiplicité géométrique égale la multiplicité algébrique.',
        mathFormula: '\dim\ker(A - \lambda I_n) = m_\lambda, \quad \sum_{\lambda \in \text{Sp}(A)} \dim\ker(A - \lambda I_n) = n',
      },
    ],
    exercises: [
      {
        id: 'exo-ccinp-maths-1',
        refCode: 'EXO-CCINP-MATHS-2023',
        source: 'CCINP MP 2023 — Calcul des puissances A^k',
        difficultyStars: 2,
        title: 'Diagonalisation d’une matrice à coefficients réels',
        statement:
          'Soit A = ((1, 2), (2, 1)). Déterminer ses valeurs propres, une base de vecteurs propres, la matrice de passage P et en déduire l’expression de A^k pour tout entier k.',
        hints: ['Calculez chi_A(X) = det(X I_2 - A) = (X-3)(X+1).'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Diagonalisation',
            content: 'Valeurs propres 3 et -1. P = ((1, 1), (1, -1)), A^k = P diag(3^k, (-1)^k) P^{-1}.',
          },
        ],
      },
    ],
  },
  {
    id: 'ccinp-phys-induction',
    concoursId: 'ccinp',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Induction Électromagnétique & Circuits RLC Couplés',
    subTitle: 'Électromagnétisme • Concours Communs INP (CCINP)',
    stream: 'CCINP MP / PSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 3,
    summary: 'Loi de Faraday-Lenz, flux magnétique, inductance propre L et mutuelle M, fem induite, oscillations forcées et résonance de tension.',
    pdfInfo: {
      fileName: 'CCINP_2023_Physique_MP.pdf',
      officialTitle: 'CONCOURS COMMUNS INP — PHYSIQUE',
      epreuve: 'Épreuve de Physique',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Loi de Faraday et Bilan Énergétique',
        content:
          'Toute variation du flux magnétique à travers un circuit fermé engendre une force électromotrice induite s’opposant par ses effets à la cause qui lui a donné naissance.',
        mathFormula: 'e(t) = -\frac{d\Phi(t)}{dt}, \quad \Phi = \iint_S \vec{B} \cdot d\vec{S}',
      },
    ],
    exercises: [
      {
        id: 'exo-ccinp-phys-1',
        refCode: 'EXO-CCINP-PHYS-2023',
        source: 'CCINP 2023 — Freinage par courants de Foucault',
        difficultyStars: 3,
        title: 'Mouvement d’une spire conductrice dans un champ magnétique non uniforme',
        statement:
          'Établir l’équation différentielle du mouvement d’une spire rectangulaire tombant dans un champ B orthogonal et déterminer sa vitesse limite de chute.',
        hints: ['Associez la loi de Faraday pour la fem induite, la loi d’Ohm, et la force de Laplace freinante.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Force de Laplace',
            content: 'm dv/dt = m g - (B^2 L^2 / R) v, d’où v_lim = m g R / (B^2 L^2).',
          },
        ],
      },
    ],
  },
  {
    id: 'ccinp-si-schemas',
    concoursId: 'ccinp',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Schémas-Blocs & Diagrammes de Bode et Black',
    subTitle: 'Automatique Linéaire • Concours Communs INP PSI',
    stream: 'CCINP PSI',
    durationEstimate: '3h 30 de travail',
    difficultyStars: 3,
    summary: 'Règles d’algèbre des schémas-blocs, fonctions de transfert en boucle ouverte et fermée, réponses fréquentielles asymptotiques et dépassement indiciel.',
    pdfInfo: {
      fileName: 'CCINP_2023_SI_PSI.pdf',
      officialTitle: 'CONCOURS COMMUNS INP — SCIENCES INDUSTRIELLES',
      epreuve: 'Sciences Industrielles de l’Ingénieur',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 5,
    },
    theorySections: [
      {
        title: 'I. Formule de Black pour la Boucle Fermée',
        content:
          'Pour un système à retour unitaire de chaîne directe C(p) G(p), la fonction de transfert en boucle fermée s’exprime simplement en fonction de la FTBO.',
        mathFormula: 'H_{BF}(p) = \frac{C(p)G(p)}{1 + C(p)G(p)}',
      },
    ],
    exercises: [
      {
        id: 'exo-ccinp-si-1',
        refCode: 'EXO-CCINP-SI-2023',
        source: 'CCINP PSI 2023 — Asservissement d’un axe numérique',
        difficultyStars: 2,
        title: 'Identification des paramètres d’un système du 2nd ordre',
        statement:
          'À partir de la réponse indicielle présentant un premier dépassement D1 = 16% au temps t1 = 0.2 s, identifier le coefficient d’amortissement xi et la pulsation propre omega_0.',
        hints: ['Utilisez la formule du dépassement D1 = exp(-pi xi / sqrt(1 - xi^2)) et du pseudo-temps t1 = pi / (omega_0 sqrt(1 - xi^2)).'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Amortissement',
            content: 'D1 = 16% correspond à xi = 0.5. Alors omega_0 = pi / (t1 sqrt(0.75)) = 18.1 rad/s.',
          },
        ],
      },
    ],
  },
  {
    id: 'ccinp-info-hachage',
    concoursId: 'ccinp',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'Dictionnaires, Tables de Hachage & Parcours BFS/DFS',
    subTitle: 'Algorithmique & Données • Concours Communs INP',
    stream: 'CCINP MP / PSI',
    durationEstimate: '3h 00 de travail',
    difficultyStars: 2,
    summary: 'Tables de hachage, résolution des collisions par chaînage ou adressage ouvert, graphes, composantes connexes et détection de cycles.',
    pdfInfo: {
      fileName: 'CCINP_2023_Informatique.pdf',
      officialTitle: 'CONCOURS COMMUNS INP — INFORMATIQUE',
      epreuve: 'Épreuve Commune d’Informatique',
      session: 'Session 2023',
      duration: '3 heures',
      totalPages: 3,
    },
    theorySections: [
      {
        title: 'I. Complexité des Tables de Hachage',
        content:
          'Sous l’hypothèse de hachage uniforme simple, les opérations d’insertion, recherche et suppression s’effectuent en temps moyen constant O(1).',
        mathFormula: 'T_{\text{recherche}} = \mathcal{O}(1 + \alpha), \quad \alpha = \frac{n}{m} \text{ (facteur de charge)}',
      },
    ],
    exercises: [
      {
        id: 'exo-ccinp-info-1',
        refCode: 'EXO-CCINP-INFO-2023',
        source: 'CCINP 2023 — Détection de cycles dans un graphe orienté',
        difficultyStars: 2,
        title: 'Algorithme de détection de cycles par coloration DFS',
        statement:
          'Écrire une fonction Python has_cycle(adj) utilisant un dictionnaire d’états (BLANC, GRIS, NOIR) pour déterminer si un graphe orienté contient un cycle.',
        hints: ['Un arc arrière vers un sommet d’état GRIS révèle la présence d’un circuit.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : DFS récursif',
            content: 'Si couleur[voisin] == GRIS: return True.',
          },
        ],
      },
    ],
  },

  // ==========================================================================
  // ÉCOLE POLYTECHNIQUE & ENS (X - ENS)
  // ==========================================================================
  {
    id: 'xens-maths-spectral',
    concoursId: 'x-ens',
    subjectId: 'maths',
    chapterNumber: 1,
    title: 'Théorème Spectral & Décomposition Polaire',
    subTitle: 'Algèbre Fondamentale • École Polytechnique & ENS MP',
    stream: 'X - ENS MP / PSI',
    durationEstimate: '5h 00 de travail',
    difficultyStars: 4,
    summary: 'Endomorphismes normaux, compacité du groupe orthogonal O(n), décomposition polaire M = OS, décomposition en valeurs singulières (SVD) et calcul fonctionnel continu.',
    pdfInfo: {
      fileName: 'X_ENS_2023_Maths_A_MP.pdf',
      officialTitle: 'CONCOURS POLYTECHNIQUE - ENS — FILIÈRE MP',
      epreuve: 'Épreuve de Mathématiques A',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 5,
    },
    theorySections: [
      {
        title: 'I. Décomposition Polaire dans GL_n(R)',
        content:
          'Pour toute matrice M dans GL_n(R), il existe un unique couple (O, S) dans O(n) x S_n^{++}(R) tel que M = O * S. L’application (O, S) -> O*S est un homéomorphisme.',
        mathFormula: 'M = O \cdot S, \quad O \in \mathcal{O}(n), \; S = \sqrt{M^T M} \in \mathcal{S}_n^{++}(\mathbb{R})',
      },
    ],
    exercises: [
      {
        id: 'exo-xens-maths-1',
        refCode: 'EXO-XENS-MATHS-2023',
        source: 'Polytechnique MP 2023 — Problème d’Algèbre',
        difficultyStars: 4,
        title: 'Sous-espaces stables par un endomorphisme symétrique',
        statement:
          'Soit u un endomorphisme autoadjoint d’un espace euclidien E. Montrer que tout sous-espace F stable par u admet son orthogonal F^\perp stable par u.',
        hints: ['Utilisez la définition <u(x), y> = <x, u(y)> pour x dans F et y dans F^perp.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Orthogonalité',
            content: 'Soit y dans F^perp. Pour tout x dans F, <x, u(y)> = <u(x), y> = 0 car u(x) in F. Donc u(y) in F^perp.',
          },
        ],
      },
    ],
  },
  {
    id: 'xens-phys-quantique',
    concoursId: 'x-ens',
    subjectId: 'physique',
    chapterNumber: 1,
    title: 'Mécanique Quantique & Puits de Potentiel Finis',
    subTitle: 'Physique Fondamentale • École Polytechnique & ENS',
    stream: 'X - ENS MP / PC',
    durationEstimate: '4h 30 de travail',
    difficultyStars: 4,
    summary: 'Équation de Schrödinger indépendante du temps, quantification de l’énergie, états liés, effet tunnel, barrières de potentiel et relations d’indétermination de Heisenberg.',
    pdfInfo: {
      fileName: 'X_ENS_2023_Physique_MP.pdf',
      officialTitle: 'CONCOURS POLYTECHNIQUE — PHYSIQUE',
      epreuve: 'Épreuve de Physique',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 6,
    },
    theorySections: [
      {
        title: 'I. Équation de Schrödinger Stationnaire',
        content:
          'Pour une particule de masse m dans un potentiel stationnaire V(x), les fonctions d’onde propres d’énergie E vérifient l’équation aux valeurs propres de l’Hamiltonien.',
        mathFormula: '-\frac{\hbar^2}{2m} \frac{d^2 \psi(x)}{dx^2} + V(x) \psi(x) = E \psi(x), \quad \int_{-\infty}^{+\infty} |\psi(x)|^2 \, dx = 1',
      },
    ],
    exercises: [
      {
        id: 'exo-xens-phys-1',
        refCode: 'EXO-XENS-PHYS-2023',
        source: 'Polytechnique MP 2023 — Effet Tunnel & Décroissance Alpha',
        difficultyStars: 4,
        title: 'Coefficient de transmission à travers une barrière rectangulaire',
        statement:
          'Calculer le coefficient de transmission T d’une particule d’énergie E < V_0 à travers une barrière de hauteur V_0 et de largeur a.',
        hints: ['Appliquez la continuité de la fonction d’onde et de sa dérivée aux deux interfaces x = 0 et x = a.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Raccordement',
            content: 'T = (1 + (V_0^2 sinh^2(k2 a)) / (4 E (V_0 - E)))^{-1} avec k2 = sqrt(2m(V_0-E))/hbar.',
          },
        ],
      },
    ],
  },
  {
    id: 'xens-si-lagrange',
    concoursId: 'x-ens',
    subjectId: 'si',
    chapterNumber: 1,
    title: 'Dynamique Analytique & Équations de Lagrange',
    subTitle: 'Mécanique Théorique • École Polytechnique & ENS PSI',
    stream: 'X - ENS PSI',
    durationEstimate: '4h 30 de travail',
    difficultyStars: 4,
    summary: 'Coordonnées généralisées, énergie cinétique, fonction de Lagrange L = T - V, forces généralisées, intégrales premières et principe de moindre action.',
    pdfInfo: {
      fileName: 'ENS_2023_SI_PSI.pdf',
      officialTitle: 'CONCOURS ENS PARIS-SACLAY — FILIÈRE PSI',
      epreuve: 'Sciences Industrielles',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 6,
    },
    theorySections: [
      {
        title: 'I. Équations d’Euler-Lagrange',
        content:
          'Pour un système mécanique holonome sans frottement à n degrés de liberté q_i, les équations du mouvement s’écrivent sous forme variationnelle.',
        mathFormula: '\frac{d}{dt} \left( \frac{\partial L}{\partial \dot{q}_i} \right) - \frac{\partial L}{\partial q_i} = Q_i^{\text{nc}}, \quad L = T - V',
      },
    ],
    exercises: [
      {
        id: 'exo-xens-si-1',
        refCode: 'EXO-XENS-SI-2023',
        source: 'ENS PSI 2023 — Pendule Double Chaotique',
        difficultyStars: 4,
        title: 'Mise en équation du pendule double articulé',
        statement:
          'Exprimer le lagrangien du système constitué de deux tiges rigides articulées dans le plan vertical et établir les équations non-linéaires couplées du mouvement.',
        hints: ['Calculez T = T_1 + T_2 et V = V_1 + V_2 en fonction des angles theta_1 et theta_2.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Lagrangien',
            content: 'Dérivation par rapport à theta_1, theta_2 et leurs vitesses angulaires.',
          },
        ],
      },
    ],
  },
  {
    id: 'xens-info-complexite',
    concoursId: 'x-ens',
    subjectId: 'info',
    chapterNumber: 1,
    title: 'NP-Complétude & Réductions Polynomiales',
    subTitle: 'Informatique Fondamentale • ENS Ulm / Lyon / Saclay',
    stream: 'ENS Info / MP',
    durationEstimate: '4h 00 de travail',
    difficultyStars: 4,
    summary: 'Machine de Turing, classes P et NP, réductions de Karp en temps polynomial, théorème de Cook-Levin, 3-SAT, CLIQUE, VERTEX-COVER et TSP.',
    pdfInfo: {
      fileName: 'ENS_2023_Informatique_Fondamentale.pdf',
      officialTitle: 'CONCOURS ENS ULM - LYON - SACLAY',
      epreuve: 'Épreuve d’Informatique Fondamentale',
      session: 'Session 2023',
      duration: '4 heures',
      totalPages: 4,
    },
    theorySections: [
      {
        title: 'I. Définition de la Classe NP et NP-complétude',
        content:
          'Un problème de décision appartient à NP s’il admet un certificat vérifiable en temps polynomial par un algorithme déterministe. Il est NP-complet s’il est dans NP et si tout problème de NP s’y réduit polynomialement.',
        mathFormula: "L \\in \\text{NP-complet} \\iff (L \\in \\text{NP}) \\; \\land \\; (\\forall L' \\in \\text{NP}, \\; L' \\le_p L)",
      },
    ],
    exercises: [
      {
        id: 'exo-xens-info-1',
        refCode: 'EXO-XENS-INFO-2023',
        source: 'ENS Ulm 2023 — Réduction de 3-SAT à CLIQUE',
        difficultyStars: 4,
        title: 'Réduction polynomiale de 3-SAT vers CLIQUE',
        statement:
          'Décrire précisément la construction du graphe G_phi associé à une formule 3-CNF phi à k clauses, tel que G_phi possède une k-clique si et seulement si phi est satisfaisable.',
        hints: ['Créez 3 sommets par clause (un pour chaque littéral), et reliez deux sommets s’ils appartiennent à des clauses distinctes et ne sont pas négations l’un de l’autre.'],
        solutionSteps: [
          {
            stepTitle: 'Étape 1 : Construction',
            content: 'Le graphe possède 3k sommets. Une k-clique choisit exactement un littéral vrai par clause sans contradiction.',
          },
        ],
      },
    ],
  },

]
// --------------------------------------------------------------------------
// 3. DATA: OFFICIAL CPGE COMPETITION EXAM PAPERS (CNC, MINES, CENTRALE, CCINP, X-ENS)
// --------------------------------------------------------------------------
export const CONCOURS_EXAMS_DATABASE: ConcoursExamItem[] = [
  // =========================================================================
  // 1. CNC (CONCOURS NATIONAL COMMUN — MAROC)
  // =========================================================================
  {
    id: 'cnc-2024-math-1',
    concoursId: 'cnc',
    subjectId: 'maths',
    year: 2024,
    session: 'Session Principale 2024',
    stream: 'MP & PSI',
    title: 'CNC 2024 — Mathématiques I',
    subtitle: 'Étude spectrale des endomorphismes de rang 1, commutant et exponentielle matricielle',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2024)',
    description: '4 parties progressives : Propriétés spectrales des opérateurs de rang 1 (u² = Tr(u)·u), dimension et base du commutant C(u), calcul explicite de l’exponentielle exp(tu), décomposition polaire et norme de Schur.',
    questions: [
      { id: 'q1', label: 'Q1. Trace et endomorphisme de rang 1', part: 'Partie I', points: 1, done: false },
      { id: 'q2', label: 'Q2. Formule fondamentale u² = Tr(u)·u', part: 'Partie I', points: 1.5, done: false },
      { id: 'q3', label: 'Q3. Polynôme minimal et spectre Sp(u)', part: 'Partie I', points: 1.5, done: false },
      { id: 'q4', label: 'Q4. Condition nécessaire et suffisante de diagonalisabilité', part: 'Partie I', points: 1.5, done: false },
      { id: 'q5', label: 'Q5. Décomposition spectrale et projecteur associé', part: 'Partie I', points: 1.5, done: false },
      { id: 'q6', label: 'Q6. Structure et base du commutant C(u)', part: 'Partie II', points: 1.5, done: false },
      { id: 'q7', label: 'Q7. Dimension de C(u) égale à n² - n + 1', part: 'Partie II', points: 1.5, done: false },
      { id: 'q8', label: 'Q8. Équation matricielle X² = u lorsque Tr(u) ≠ 0', part: 'Partie II', points: 1.5, done: false },
      { id: 'q9', label: 'Q9. Étude de l’équation X² = u dans le cas nilpotent', part: 'Partie II', points: 1.5, done: false },
      { id: 'q10', label: 'Q10. Calcul explicite de la série de l’exponentielle exp(tu)', part: 'Partie III', points: 1.5, done: false },
      { id: 'q11', label: 'Q11. Sous-groupe à un paramètre {exp(tu), t ∈ ℝ}', part: 'Partie III', points: 1, done: false },
      { id: 'q12', label: 'Q12. Résolution du système différentiel X’(t) = u(X(t))', part: 'Partie III', points: 1.5, done: false },
      { id: 'q13', label: 'Q13. Dérivée directionnelle et différentielle de exp en 0', part: 'Partie III', points: 1, done: false },
      { id: 'q14', label: 'Q14. Matrice de Gram et norme subordonnée ||u||₂', part: 'Partie IV', points: 1, done: false },
      { id: 'q15', label: 'Q15. Adjoint u* et projection orthogonale sur Im(u)', part: 'Partie IV', points: 1, done: false },
      { id: 'q16', label: 'Q16. Décomposition polaire et synthèse', part: 'Partie IV', points: 1, done: false },
    ],
  },
  {
    id: 'cnc-2023-math-2',
    concoursId: 'cnc',
    subjectId: 'maths',
    year: 2023,
    session: 'Session Principale 2023',
    stream: 'MP',
    title: 'CNC 2023 — Mathématiques II',
    subtitle: 'Séries entières, transformée de Laplace discrète et équations différentielles linéaires',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2023)',
    description: 'Rayon de convergence de séries génératrices, inversion de transformée discrète, comportement asymptotique aux bords et application aux systèmes différentiels couplés.',
  },
  {
    id: 'cnc-2022-math-1',
    concoursId: 'cnc',
    subjectId: 'maths',
    year: 2022,
    session: 'Session Principale 2022',
    stream: 'TSI & PSI',
    title: 'CNC 2022 — Mathématiques I',
    subtitle: 'Espaces préhilbertiens réels, matrices symétriques positives et formes quadratiques',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2022)',
    description: 'Inégalités de Cauchy-Schwarz et de Hadamard, décomposition de Cholesky A = L L^T, quotient de Rayleigh et approximation par moindres carrés.',
  },
  {
    id: 'cnc-2024-phys-1',
    concoursId: 'cnc',
    subjectId: 'physique',
    year: 2024,
    session: 'Session Principale 2024',
    stream: 'MP & PSI',
    title: 'CNC 2024 — Physique I',
    subtitle: 'Électrodynamique classique, ondes guidées en guide rectangulaire et cavité résonante',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2024)',
    description: 'Modes TE et TM, fréquence de coupure, dissipation ohmique pariétale, facteur de qualité d’une cavité hyperfréquence et transmission d’énergie RF.',
  },
  {
    id: 'cnc-2023-phys-2',
    concoursId: 'cnc',
    subjectId: 'physique',
    year: 2023,
    session: 'Session Principale 2023',
    stream: 'MP & PSI',
    title: 'CNC 2023 — Physique II & Chimie',
    subtitle: 'Thermodynamique industrielle : cycle combiné turbine gaz-vapeur et pyrométallurgie',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2023)',
    description: 'Bilans exergétiques, cycle de Rankine avec surchauffe, détente isentropique et diagrammes d’Ellingham pour la réduction du fer et du zinc.',
  },
  {
    id: 'cnc-2024-si-1',
    concoursId: 'cnc',
    subjectId: 'si',
    year: 2024,
    session: 'Session Principale 2024',
    stream: 'PSI & TSI',
    title: 'CNC 2024 — Sciences Industrielles',
    subtitle: 'Étude et asservissement d’un robot chirurgical mini-invasif télé-opéré à retour d’effort',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 5,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2024)',
    description: 'Cinématique analytique directe et inverse, modèle dynamique par formalisme de Lagrange, synthèse de correcteurs PID et PIDF avec rejet de perturbation.',
  },
  {
    id: 'cnc-2023-si-1',
    concoursId: 'cnc',
    subjectId: 'si',
    year: 2023,
    session: 'Session Principale 2023',
    stream: 'MP',
    title: 'CNC 2023 — Sciences Industrielles',
    subtitle: 'Modélisation cinématique et dynamique d’un banc d’essai d’éolienne offshore flottante',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2023)',
    description: 'Torseurs d’actions mécaniques de houle, matrice d’inertie d’un flotteur cylindrique, réponse fréquentielle et stabilité de pitch/roll.',
  },
  {
    id: 'cnc-2024-info-1',
    concoursId: 'cnc',
    subjectId: 'info',
    year: 2024,
    session: 'Session Principale 2024',
    stream: 'MP & PSI',
    title: 'CNC 2024 — Informatique & Algorithmique',
    subtitle: 'Graphes orientés pondérés, plus court chemin de Dijkstra et flot maximal de Ford-Fulkerson',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2024)',
    description: 'Représentation par listes d’adjacence, file de priorité par tas binaire, algorithme d’Edmonds-Karp en O(V E²), application à l’optimisation du réseau de transport national.',
  },
  {
    id: 'cnc-2023-info-1',
    concoursId: 'cnc',
    subjectId: 'info',
    year: 2023,
    session: 'Session Principale 2023',
    stream: 'TSI & PSI',
    title: 'CNC 2023 — Informatique & Programmation',
    subtitle: 'Programmation dynamique, distance d’édition de Levenshtein et arbres préfixes (Trie)',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'ROYAUME DU MAROC — MINISTÈRE DE L’ENSEIGNEMENT SUPÉRIEUR (CNC 2023)',
    description: 'Structures en arbre de recherche, mémoïsation descendante et tabulaire ascendante, analyse de complexité spatiale et temporelle, implémentation Python.',
  },

  // =========================================================================
  // 2. MINES-PONTS (CONCOURS COMMUN MINES-PONTS — FRANCE)
  // =========================================================================
  {
    id: 'mines-2024-math-1',
    concoursId: 'mines',
    subjectId: 'maths',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP',
    title: 'Mines-Ponts 2024 — Mathématiques I',
    subtitle: 'Espaces vectoriels normés, théorème de Baire et sous-espaces invariants d’opérateurs',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 4,
    institution: 'CONCOURS COMMUN MINES-PONTS — SESSION 2024',
    description: 'Espaces de Banach, théorème de Banach-Steinhaus, spectre d’un opérateur continu, lemme de Riesz et propriétés topologiques fines.',
  },
  {
    id: 'mines-2023-math-2',
    concoursId: 'mines',
    subjectId: 'maths',
    year: 2023,
    session: 'Session 2023',
    stream: 'MP & PC',
    title: 'Mines-Ponts 2023 — Mathématiques II',
    subtitle: 'Intégrales dépendant d’un paramètre, formule sommatoire d’Euler-Maclaurin et fonction Zêta',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS COMMUN MINES-PONTS — SESSION 2023',
    description: 'Prolongement méromorphe de la fonction Zêta de Riemann, équation fonctionnelle, nombres de Bernoulli et estimation asymptotique de sommes partielles.',
  },
  {
    id: 'mines-2024-phys-1',
    concoursId: 'mines',
    subjectId: 'physique',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PC',
    title: 'Mines-Ponts 2024 — Physique I',
    subtitle: 'Physique quantique : puits de potentiel couplés, oscillation de Rabi et effet tunnel résonant',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS COMMUN MINES-PONTS — SESSION 2024',
    description: 'Équation de Schrödinger 1D, matrice de transfert de barrières quantiques, levée de dégénérescence et application au qubit supraconducteur.',
  },
  {
    id: 'mines-2024-si-1',
    concoursId: 'mines',
    subjectId: 'si',
    year: 2024,
    session: 'Session 2024',
    stream: 'PSI',
    title: 'Mines-Ponts 2024 — Sciences Industrielles',
    subtitle: 'Contrôle actif d’un exosquelette d’assistance à la marche pour patients hémiplégiques',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS COMMUN MINES-PONTS — SESSION 2024',
    description: 'Modèle biomécanique multi-corps rigides, équations de Gibbs-Appell, compensation de gravité et commande par impédance mécanique.',
  },
  {
    id: 'mines-2024-info-1',
    concoursId: 'mines',
    subjectId: 'info',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP, PC & PSI',
    title: 'Mines-Ponts 2024 — Informatique Commune',
    subtitle: 'Compression entropique de Huffman et structures de hachage par sondage quadratique',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS COMMUN MINES-PONTS — SESSION 2024',
    description: 'Arbres de décision optimaux, codage préfixe à longueur variable, gestion des collisions et théorèmes d’entropie de Shannon.',
  },

  // =========================================================================
  // 3. CENTRALE-SUPÉLEC (FRANCE)
  // =========================================================================
  {
    id: 'centrale-2024-math-1',
    concoursId: 'centrale',
    subjectId: 'maths',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PSI',
    title: 'Centrale-Supélec 2024 — Mathématiques I',
    subtitle: 'Probabilités discrètes, marches aléatoires sur les graphes et temps d’atteinte stationnaire',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS CENTRALE-SUPÉLEC — SESSION 2024',
    description: 'Chaînes de Markov irréductibles apériodiques, matrice de transition stochastique, temps de retour, inégalité de trou spectral et algorithme PageRank.',
  },
  {
    id: 'centrale-2023-math-2',
    concoursId: 'centrale',
    subjectId: 'maths',
    year: 2023,
    session: 'Session 2023',
    stream: 'MP',
    title: 'Centrale-Supélec 2023 — Mathématiques II',
    subtitle: 'Calcul différentiel, géométrie des sous-variétés et multiplicateur de Lagrange',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS CENTRALE-SUPÉLEC — SESSION 2023',
    description: 'Théorème d’inversion locale, immersion et submersion, extrema liés, courbure géodésique et application à l’optimisation sous contraintes quadratiques.',
  },
  {
    id: 'centrale-2024-phys-1',
    concoursId: 'centrale',
    subjectId: 'physique',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PSI',
    title: 'Centrale-Supélec 2024 — Physique & Chimie',
    subtitle: 'Ondes acoustiques non linéaires et effets thermo-acoustiques dans les milieux poreux',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS CENTRALE-SUPÉLEC — SESSION 2024',
    description: 'Équations d’Euler compressibles linéarisées, impédance acoustique spécifique, onde de choc faible et pompes à chaleur thermo-acoustiques sans fluide frigorigène.',
  },
  {
    id: 'centrale-2024-si-1',
    concoursId: 'centrale',
    subjectId: 'si',
    year: 2024,
    session: 'Session 2024',
    stream: 'PSI',
    title: 'Centrale-Supélec 2024 — Sciences Industrielles',
    subtitle: 'Stabilisation multivariable et navigation inertielle d’un drone quadrirotor en environnement perturbé',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 5,
    institution: 'CONCOURS CENTRALE-SUPÉLEC — SESSION 2024',
    description: 'Angles d’Euler (lacet, tangage, roulis), commande linéaire quadratique (LQR), filtre de Kalman discret et découplage dynamique des 4 axes rotoriques.',
  },
  {
    id: 'centrale-2024-info-1',
    concoursId: 'centrale',
    subjectId: 'info',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & TSI',
    title: 'Centrale-Supélec 2024 — Informatique',
    subtitle: 'Algorithme heuristique A*, recherche de chemins optimaux et automates d’états finis',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 4,
    totalPages: 4,
    institution: 'CONCOURS CENTRALE-SUPÉLEC — SESSION 2024',
    description: 'Heuristiques admissibles et cohérentes, déterminisation d’automates finis non déterministes (AFN vers AFD), minimisation de Hopcroft et expression rationnelle.',
  },

  // =========================================================================
  // 4. CCINP (CONCOURS COMMUNS INP / EX-CCP — FRANCE)
  // =========================================================================
  {
    id: 'ccinp-2024-math-1',
    concoursId: 'ccinp',
    subjectId: 'maths',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP',
    title: 'CCINP 2024 — Mathématiques I',
    subtitle: 'Algèbre bilinéaire, matrices circulantes et diagonalisation dans les espaces hermitiens',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'CONCOURS COMMUNS INP (CCINP) — SESSION 2024',
    description: 'Endomorphisme de décalage, base de Fourier discrète, valeurs propres d’une matrice circulante, théorème spectral pour les matrices normales.',
  },
  {
    id: 'ccinp-2023-math-2',
    concoursId: 'ccinp',
    subjectId: 'maths',
    year: 2023,
    session: 'Session 2023',
    stream: 'MP & PSI',
    title: 'CCINP 2023 — Mathématiques II',
    subtitle: 'Séries de Fourier, équation de la chaleur 1D et convergence uniforme',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'CONCOURS COMMUNS INP (CCINP) — SESSION 2023',
    description: 'Théorème de Dirichlet et de Parseval, séparation de variables, unicité de la solution par principe du maximum et dissipation de l’énergie thermique.',
  },
  {
    id: 'ccinp-2024-phys-1',
    concoursId: 'ccinp',
    subjectId: 'physique',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PSI',
    title: 'CCINP 2024 — Physique',
    subtitle: 'Interférométrie optique : interféromètre de Michelson et spectrométrie par transformée de Fourier',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'CONCOURS COMMUNS INP (CCINP) — SESSION 2024',
    description: 'Franges d’égale inclinaison et d’égale épaisseur, cohérence temporelle et spatiale, calcul de l’interférogramme et résolution spectrale du doublet jaune du sodium.',
  },
  {
    id: 'ccinp-2024-si-1',
    concoursId: 'ccinp',
    subjectId: 'si',
    year: 2024,
    session: 'Session 2024',
    stream: 'PSI',
    title: 'CCINP 2024 — Sciences Industrielles',
    subtitle: 'Asservissement de position et de vitesse d’une table d’usinage de précision 3 axes',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'CONCOURS COMMUNS INP (CCINP) — SESSION 2024',
    description: 'Schéma-blocs fonctionnels, marges de phase et de gain dans les diagrammes de Bode et Black-Nichols, compensation d’avance de phase.',
  },
  {
    id: 'ccinp-2024-info-1',
    concoursId: 'ccinp',
    subjectId: 'info',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PSI',
    title: 'CCINP 2024 — Informatique Commune',
    subtitle: 'Algorithmes de parcours de graphes (BFS/DFS), détection de cycles et tri topologique',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 3,
    totalPages: 4,
    institution: 'CONCOURS COMMUNS INP (CCINP) — SESSION 2024',
    description: 'Arbre couvrant de poids minimal (Kruskal avec structure Union-Find), détection de composantes fortement connexes (Kosaraju), complexité asymptotique.',
  },

  // =========================================================================
  // 5. X - ENS (ÉCOLE POLYTECHNIQUE & ENS — FRANCE)
  // =========================================================================
  {
    id: 'xens-2024-math-1',
    concoursId: 'x-ens',
    subjectId: 'maths',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP',
    title: 'X - ENS 2024 — Mathématiques A',
    subtitle: 'Groupes compacts, algèbres de Lie et représentations irréductibles de SO(3) et SU(2)',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 4,
    institution: 'ÉCOLE POLYTECHNIQUE & ÉCOLES NORMALES SUPÉRIEURES (X-ENS 2024)',
    description: 'Application exponentielle sur les matrices antisymétriques, revêtement à deux feuillets de SO(3) par SU(2), décomposition en harmoniques sphériques.',
  },
  {
    id: 'xens-2023-math-2',
    concoursId: 'x-ens',
    subjectId: 'maths',
    year: 2023,
    session: 'Session 2023',
    stream: 'MP',
    title: 'X - ENS 2023 — Mathématiques B',
    subtitle: 'Théorie de la mesure, espaces L^p, injection de Sobolev et distributions tempérées',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 4,
    institution: 'ÉCOLE POLYTECHNIQUE & ÉCOLES NORMALES SUPÉRIEURES (X-ENS 2023)',
    description: 'Densité de l’espace de Schwartz S(ℝ), convolution régularisante, dérivation au sens des distributions et problème aux limites elliptique.',
  },
  {
    id: 'xens-2024-phys-1',
    concoursId: 'x-ens',
    subjectId: 'physique',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP & PC',
    title: 'X - ENS 2024 — Physique',
    subtitle: 'Condensats de Bose-Einstein : équation de Gross-Pitaevskii, vortex quantiques et superfluidité',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 4,
    institution: 'ÉCOLE POLYTECHNIQUE & ÉCOLES NORMALES SUPÉRIEURES (X-ENS 2024)',
    description: 'Statistique quantique de Bose, température critique de condensation, équation non linéaire de Gross-Pitaevskii, quantification de la circulation et critère de Landau.',
  },
  {
    id: 'xens-2024-si-1',
    concoursId: 'x-ens',
    subjectId: 'si',
    year: 2024,
    session: 'Session 2024',
    stream: 'PSI',
    title: 'X - ENS 2024 — Sciences Industrielles',
    subtitle: 'Modélisation non linéaire aéroélastique et commande prédictive robuste d’un lanceur spatial réutilisable',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 5,
    institution: 'ÉCOLE POLYTECHNIQUE & ÉCOLES NORMALES SUPÉRIEURES (X-ENS 2024)',
    description: 'Guidage par poussée vectorielle (gimbaling), instabilité de flottement (flutter), formulation hamiltonienne des équations de vol et commande par platitude différentielle.',
  },
  {
    id: 'xens-2024-info-1',
    concoursId: 'x-ens',
    subjectId: 'info',
    year: 2024,
    session: 'Session 2024',
    stream: 'MP Option Info',
    title: 'X - ENS 2024 — Informatique Fondamentale',
    subtitle: 'Complexité algorithmique descriptive, réductions polynomiales et classes P, NP et PSPACE',
    durationHours: 4,
    durationString: 'Durée : 4 heures',
    difficultyStars: 5,
    totalPages: 4,
    institution: 'ÉCOLE POLYTECHNIQUE & ÉCOLES NORMALES SUPÉRIEURES (X-ENS 2024)',
    description: 'Machine de Turing alternante, théorème de Savitch, problème QBF (Quantified Boolean Formula) PSPACE-complet et jeux combinatoires à deux joueurs.',
  },
]
