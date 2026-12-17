'use client'

import React, { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Folder,
  FolderOpen,
  FolderPlus,
  FileText,
  Plus,
  DotsThree,
  ArrowLeft,
  MagnifyingGlass,
  CheckCircle,
  Clock,
  Trash,
  PencilSimple,
  Calculator,
  Atom,
  Gear,
  Terminal,
  Trophy,
  Check,
  Eye,
  Funnel,
  X,
  ShareNetwork,
} from '@phosphor-icons/react'
import { DepositedPochettes } from '@/components/DepositedPochettes'
import { PochetteCard, pochetteGrid } from '@/components/PochetteCard'
import { PochetteDocuments } from '@/components/PochetteDocuments'
import { useSessionUser } from '@/components/SessionProvider'
import { loadPochetteWorkspace, savePochetteWorkspace } from '@/lib/pochette-storage'
import { groupPochettePages } from '@/lib/pochette-navigation'
import { readSearchParams, updateUrlParams } from '@/lib/url-navigation'
import type { SheetBlock } from '@/lib/pochette-flow'

// --------------------------------------------------------------------------
// TYPES & DATA STRUCTURES
// --------------------------------------------------------------------------

export type SubjectCategory = 'maths' | 'physique' | 'si' | 'info' | 'concours'

export type PageStatus = 'À réviser' | 'En cours' | 'Maîtrisé' | 'Validé CNC'

export interface AttachedPdfDoc {
  id: string
  name: string
  size: string
  type: 'énoncé' | 'corrigé' | 'rapport'
  year?: string
  concours?: string
  url?: string
}

export interface NotionPage {
  id: string
  folderId: string
  subfolderId: string
  title: string
  subject: SubjectCategory
  subjectLabel: string
  status: PageStatus
  targetConcours: string[]
  updatedAt: string
  callout?: string
  blocks?: SheetBlock[]
  contentMarkdown: string
  latexFormulas: string[]
  attachedPdfs: AttachedPdfDoc[]
}

export interface SubFolder {
  id: string
  name: string
  icon?: string
}

export interface PochetteFolder {
  id: string
  title: string
  subtitle: string
  subject: SubjectCategory
  subjectLabel: string
  fileCountText: string
  accentColor: string
  gradient: string
  meshOrbs: string[]
  tag: string
  createdAt: string
  subfolders: SubFolder[]
}

// --------------------------------------------------------------------------
// INITIAL SEED DATA
// --------------------------------------------------------------------------

const INITIAL_POCHETTES: PochetteFolder[] = [
  {
    id: 'f-maths-reduc',
    title: 'TD — Réduction des Endomorphismes',
    subtitle: 'Polynôme minimal, sous-espaces stables & Dunford',
    subject: 'maths',
    subjectLabel: 'Mathématiques',
    fileCountText: '3 énoncés CNC • 5 corrigés',
    accentColor: '#6366f1',
    gradient: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 35%, #4338ca 70%, #1e1b4b 100%)',
    meshOrbs: ['#818cf8', '#a855f7', '#4f46e5'],
    tag: 'MATH',
    createdAt: '18 Octobre 2026',
    subfolders: [
      { id: 'sub-m1', name: 'Cours & Théorèmes Clés' },
      { id: 'sub-m2', name: 'Exercices Incontournables CNC' },
      { id: 'sub-m3', name: 'Annales Récentes MP & PSI' },
    ],
  },
  {
    id: 'f-cnc-corriges',
    title: 'Corrigés & Rapports CNC',
    subtitle: 'Rapports de jury & méthodologie des épreuves officielles',
    subject: 'concours',
    subjectLabel: 'Concours CNC',
    fileCountText: '8 corrigés • 4 rapports CNC',
    accentColor: '#f59e0b',
    gradient: 'linear-gradient(135deg, #451a03 0%, #78350f 35%, #b45309 70%, #292524 100%)',
    meshOrbs: ['#fbbf24', '#f97316', '#d97706'],
    tag: 'CNC',
    createdAt: '15 Octobre 2026',
    subfolders: [
      { id: 'sub-c1', name: 'Rapports de Jury 2022-2025' },
      { id: 'sub-c2', name: 'Barèmes & Conseils de Rédaction' },
      { id: 'sub-c3', name: 'Sujets Concours Blancs' },
    ],
  },
  {
    id: 'f-phys-ondes',
    title: 'Physique — Électromagnétisme & Ondes',
    subtitle: 'Équations de Maxwell, induction & guides d’ondes',
    subject: 'physique',
    subjectLabel: 'Physique & Chimie',
    fileCountText: '4 fiches KaTeX • 2 sujets Mines',
    accentColor: '#0284c7',
    gradient: 'linear-gradient(135deg, #082f49 0%, #0369a1 35%, #0284c7 70%, #0c4a6e 100%)',
    meshOrbs: ['#38bdf8', '#06b6d4', '#0284c7'],
    tag: 'PHYS',
    createdAt: '16 Octobre 2026',
    subfolders: [
      { id: 'sub-p1', name: 'Synthèse Maxwell & Énergie' },
      { id: 'sub-p2', name: 'Problèmes d’Induction & Bilans' },
      { id: 'sub-p3', name: 'Optique Ondulatoire' },
    ],
  },
  {
    id: 'f-info-graphes',
    title: 'Informatique — Graphes & Dijkstra',
    subtitle: 'Parcours BFS/DFS, plus courts chemins & programmation dynamique',
    subject: 'info',
    subjectLabel: 'Informatique',
    fileCountText: '6 scripts Python • 3 fiches',
    accentColor: '#10b981',
    gradient: 'linear-gradient(135deg, #022c22 0%, #065f46 35%, #059669 70%, #064e3b 100%)',
    meshOrbs: ['#34d399', '#10b981', '#059669'],
    tag: 'INFO',
    createdAt: '12 Octobre 2026',
    subfolders: [
      { id: 'sub-i1', name: 'Algorithmes de Graphes' },
      { id: 'sub-i2', name: 'Complexité & Optimisation' },
      { id: 'sub-i3', name: 'Bases de Données SQL' },
    ],
  },
  {
    id: 'f-si-automatique',
    title: 'SII — Asservissements & Réponses Fréquentielles',
    subtitle: 'Schémas blocs, diagrammes de Bode & marges de stabilité',
    subject: 'si',
    subjectLabel: 'Sciences Industrielles',
    fileCountText: '4 fiches • 2 TD CNC',
    accentColor: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #2e1065 0%, #581c87 35%, #7e22ce 70%, #3b0764 100%)',
    meshOrbs: ['#a855f7', '#c084fc', '#7c3aed'],
    tag: 'SII',
    createdAt: '10 Octobre 2026',
    subfolders: [
      { id: 'sub-s1', name: 'Critère du Revers & Marges' },
      { id: 'sub-s2', name: 'Correcteurs PID & Avance de Phase' },
      { id: 'sub-s3', name: 'Cinématique 3D & Torseurs' },
    ],
  },
  {
    id: 'f-elite-mines',
    title: 'Mines-Ponts & X-ENS — Sujets d’Élite',
    subtitle: 'Sélection d’épreuves pour la préparation aux concours parisiens',
    subject: 'concours',
    subjectLabel: 'Concours Communs',
    fileCountText: '6 énoncés • 3 corrigés types',
    accentColor: '#ec4899',
    gradient: 'linear-gradient(135deg, #500724 0%, #831843 35%, #be185d 70%, #700732 100%)',
    meshOrbs: ['#f472b6', '#fb7185', '#db2777'],
    tag: 'ÉLITE',
    createdAt: '08 Octobre 2026',
    subfolders: [
      { id: 'sub-e1', name: 'Maths 1 & 2 Mines-Ponts MP' },
      { id: 'sub-e2', name: 'Physique X-ENS Ulm' },
      { id: 'sub-e3', name: 'Questions Ouvertes & Oraux' },
    ],
  },
]

const INITIAL_PAGES: NotionPage[] = [
  {
    id: 'page-1',
    folderId: 'f-maths-reduc',
    subfolderId: 'sub-m1',
    title: 'Polynôme Minimal et Théorème de Cayley-Hamilton — Méthode CNC',

    subject: 'maths',
    subjectLabel: 'Mathématiques',
    status: 'Validé CNC',

    targetConcours: ['CNC MP/PSI', 'Mines-Ponts', 'Centrale'],
    updatedAt: '19 Octobre 2026',
    callout:
      'Astuce du Jury CNC : Si la question est formulée sous la forme « En déduire que... », ne recalculer jamais le polynôme caractéristique ! Utilisez directement le fait que le polynôme minimal divise tout polynôme annulateur non nul.',
    contentMarkdown: `### 1. Définition et Propriétés Fondamentales
Soit $E$ un $\\mathbb{K}$-espace vectoriel de dimension finie $n \\ge 1$, et $u \\in \\mathcal{L}(E)$.
L'idéal annulateur de $u$ est non trivial et engendré par un unique polynôme unitaire $\\pi_u(X)$ appelé **polynôme minimal** de $u$.

- $\\pi_u(X)$ est le polynôme unitaire de plus petit degré annulant $u$.
- Tout polynôme $P \\in \\mathbb{K}[X]$ annulant $u$ est un multiple de $\\pi_u(X)$ :
$$P(u) = 0 \\iff \\pi_u(X) \\mid P(X)$$

### 2. Théorème de Cayley-Hamilton
Le polynôme caractéristique $\\chi_u(X) = \\det(XI - u)$ est un polynôme annulateur pour $u$ :
$$\\chi_u(u) = 0_{\\mathcal{L}(E)}$$
Par conséquent, on a la relation de divisibilité canonique :
$$\\pi_u(X) \\mid \\chi_u(X)$$

### 3. Critère de Diagonalisabilité Absolu
Un endomorphisme $u$ est diagonalisable sur $\\mathbb{K}$ si et seulement si son polynôme minimal $\\pi_u(X)$ est **scindé à racines simples** sur $\\mathbb{K}$ :
$$\\pi_u(X) = \\prod_{k=1}^r (X - \\lambda_k) \\quad \\text{avec } \\lambda_i \\ne \\lambda_j$$`,
    latexFormulas: [
      '\\chi_u(X) = \\det(XI - u) = X^n - \\mathrm{Tr}(u) X^{n-1} + \\dots + (-1)^n \\det(u)',
      '\\pi_u(X) \\mid \\chi_u(X) \\quad \\text{et} \\quad \\mathrm{Sp}(u) = \\mathrm{Rac}(\\pi_u)',
      'E = \\bigoplus_{\\lambda \\in \\mathrm{Sp}(u)} \\ker(u - \\lambda \\mathrm{id}_E) \\iff \\pi_u \\text{ est scindé à racines simples}',
    ],
    attachedPdfs: [
      {
        id: 'pdf-cnc-2024-m1',
        name: 'CNC_2024_Maths1_MP_Enonce.pdf',
        size: '1.4 Mo',
        type: 'énoncé',
        year: '2024',
        concours: 'CNC',
      },
      {
        id: 'pdf-cnc-2024-rep',
        name: 'Rapport_Jury_CNC_2024_Maths.pdf',
        size: '850 Ko',
        type: 'rapport',
        year: '2024',
        concours: 'CNC',
      },
      {
        id: 'pdf-corr-cayley',
        name: 'Corrige_Officiel_Dunford_Cayley.pdf',
        size: '2.1 Mo',
        type: 'corrigé',
        year: '2024',
        concours: 'CNC',
      },
    ],
  },
  {
    id: 'page-2',
    folderId: 'f-maths-reduc',
    subfolderId: 'sub-m2',
    title: 'Décomposition de Dunford & Calcul des Puissances $A^k$',

    subject: 'maths',
    subjectLabel: 'Mathématiques',
    status: 'En cours',

    targetConcours: ['CNC MP', 'Centrale'],
    updatedAt: '17 Octobre 2026',
    callout:
      'Remarque Algèbre : La décomposition $A = D + N$ avec $DN = ND$ et $N^p = 0$ permet d’appliquer la formule du binôme de Newton pour calculer $A^k$ sans diagonalisation explicite si $\\chi_A$ est seulement scindé.',
    contentMarkdown: `### Méthode Pratique pour Calculer $A^k$ via Dunford
1. Vérifier que $\\chi_A(X)$ est scindé sur $\\mathbb{K}$.
2. Déterminer la matrice diagonale $D$ et nilpotente $N$ telles que :
$$A = D + N \\quad \\text{avec } DN = ND \\text{ et } N^p = 0 \\quad (p \\le n)$$
3. Appliquer le binôme de Newton pour tout $k \\ge p$ :
$$A^k = (D + N)^k = \\sum_{j=0}^{p-1} \\binom{k}{j} D^{k-j} N^j$$`,
    latexFormulas: [
      'A = D + N, \\quad DN = ND, \\quad N^{\\mathrm{deg}(\\pi)} = 0',
      'A^k = \\sum_{j=0}^{\\min(k, p-1)} \\binom{k}{j} D^{k-j} N^j',
    ],
    attachedPdfs: [
      {
        id: 'pdf-dunford-ex',
        name: 'TD_Dunford_Calcul_Puissances.pdf',
        size: '920 Ko',
        type: 'énoncé',
        year: '2025',
        concours: 'CNC',
      },
    ],
  },
  {
    id: 'page-3',
    folderId: 'f-phys-ondes',
    subfolderId: 'sub-p1',
    title: 'Équations de Maxwell & Propagation des Ondes Électromagnétiques (OEM)',

    subject: 'physique',
    subjectLabel: 'Physique & Chimie',
    status: 'Validé CNC',

    targetConcours: ['CNC MP/PSI', 'Mines-Ponts'],
    updatedAt: '18 Octobre 2026',
    callout:
      'Rapport CNC Physique : N’oubliez jamais d’expliciter la symétrie du problème avant d’appliquer le théorème d’Ampère ou le théorème de Gauss. Le vecteur de Poynting $\\vec{\\Pi}$ est systématiquement demandé.',
    contentMarkdown: `### 1. Formulations Locales de Maxwell
Dans un milieu linéaire, homogène et isotrope :
$$\\nabla \\cdot \\vec{E} = \\frac{\\rho}{\\varepsilon_0}, \\quad \\nabla \\cdot \\vec{B} = 0$$
$$\\nabla \\times \\vec{E} = -\\frac{\\partial \\vec{B}}{\\partial t}, \\quad \\nabla \\times \\vec{B} = \\mu_0 \\vec{j} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\vec{E}}{\\partial t}$$

### 2. Équation de D'Alembert dans le Vide
En l'absence de charges et de courants ($\\rho = 0$, $\\vec{j} = \\vec{0}$) :
$$\\Delta \\vec{E} - \\frac{1}{c^2} \\frac{\\partial^2 \\vec{E}}{\\partial t^2} = \\vec{0} \\quad \\text{avec } c = \\frac{1}{\\sqrt{\\varepsilon_0 \\mu_0}}$$

### 3. Bilan d'Énergie et Vecteur de Poynting
Le flux d'énergie électromagnétique à travers une surface fermée est régi par :
$$\\vec{\\Pi} = \\frac{\\vec{E} \\times \\vec{B}}{\\mu_0}, \\quad \\frac{\\partial u_{em}}{\\partial t} + \\nabla \\cdot \\vec{\\Pi} = -\\vec{j} \\cdot \\vec{E}$$`,
    latexFormulas: [
      '\\vec{\\Pi} = \\frac{\\vec{E} \\times \\vec{B}}{\\mu_0}',
      'u_{em} = \\frac{1}{2} \\varepsilon_0 E^2 + \\frac{1}{2\\mu_0} B^2',
      '\\Delta \\vec{B} - \\frac{1}{c^2} \\frac{\\partial^2 \\vec{B}}{\\partial t^2} = \\vec{0}',
    ],
    attachedPdfs: [
      {
        id: 'pdf-maxwell-mines',
        name: 'Mines_2024_Physique_MP_Enonce.pdf',
        size: '2.1 Mo',
        type: 'énoncé',
        year: '2024',
        concours: 'Mines',
      },
      {
        id: 'pdf-ondes-corr',
        name: 'Corrige_Officiel_Ondes_2024.pdf',
        size: '1.2 Mo',
        type: 'corrigé',
        year: '2024',
        concours: 'CNC',
      },
    ],
  },
  {
    id: 'page-4',
    folderId: 'f-info-graphes',
    subfolderId: 'sub-i1',
    title: 'Algorithme de Dijkstra et Complexité avec Tas Binaire (`heapq`)',

    subject: 'info',
    subjectLabel: 'Informatique',
    status: 'Maîtrisé',

    targetConcours: ['CNC MP/PSI/TSI'],
    updatedAt: '14 Octobre 2026',
    callout:
      'Piège Fréquent CNC Info : L’utilisation d’un tableau simple pour trouver le sommet de distance minimale induit une complexité en $\\mathcal{O}(|S|^2)$. Avec le module `heapq`, on atteint $\\mathcal{O}((|S| + |A|) \\log |S|)$.',
    contentMarkdown: `### Implémentation Optimale en Python 3
\`\`\`python
import heapq

def dijkstra(graphe, depart):
    distances = {sommet: float('inf') for sommet in graphe}
    distances[depart] = 0
    file_prio = [(0, depart)]
    predecesseurs = {depart: None}

    while file_prio:
        d_u, u = heapq.heappop(file_prio)
        if d_u > distances[u]:
            continue

        for v, poids in graphe[u]:
            nouvelle_dist = d_u + poids
            if nouvelle_dist < distances[v]:
                distances[v] = nouvelle_dist
                predecesseurs[v] = u
                heapq.heappush(file_prio, (nouvelle_dist, v))

    return distances, predecesseurs
\`\`\``,
    latexFormulas: [
      '\\mathcal{O}((|S| + |A|) \\log |S|) \\quad \\text{avec file de priorité binaire}',
    ],
    attachedPdfs: [
      {
        id: 'pdf-info-cnc23',
        name: 'CNC_2023_Informatique_MP_Enonce.pdf',
        size: '980 Ko',
        type: 'énoncé',
        year: '2023',
        concours: 'CNC',
      },
    ],
  },
  {
    id: 'page-5',
    folderId: 'f-cnc-corriges',
    subfolderId: 'sub-c1',
    title: 'Synthèse des Rapports de Jury CNC 2022-2025 — Épreuves Écrites',

    subject: 'concours',
    subjectLabel: 'Concours CNC',
    status: 'Validé CNC',

    targetConcours: ['CNC Tous Groupes'],
    updatedAt: '15 Octobre 2026',
    callout:
      'Règle d’Or du Concours : La rigueur de justification prime sur la vitesse. Tout résultat parachuté sans preuve ou théorème nommé vaut 0 point à la question.',
    contentMarkdown: `### Recommandations Officielles des Présidents de Jury
1. **Lisibilité et présentation** : Encadrez vos résultats finaux à la règle. Ne sautez pas plus d’une ligne entre les questions.
2. **Nommer les théorèmes** : Mentionnez impérativement « D’après le théorème de convergence dominée... », « Par le théorème de Fubini... », etc.
3. **Vérifier les hypothèses** : Continuité par morceaux, intégrabilité, compacité, ouvert/fermé.
4. **Calcul différentiel** : Explicitez toujours la classe $\\mathcal{C}^1$ ou $\\mathcal{C}^2$ avant de dériver.`,
    latexFormulas: [
      '\\lim_{n \\to \\infty} \\int_I f_n(t)\\,\\mathrm{d}t = \\int_I \\lim_{n \\to \\infty} f_n(t)\\,\\mathrm{d}t',
    ],
    attachedPdfs: [
      {
        id: 'pdf-cnc-rep-compil',
        name: 'Compilation_Rapports_CNC_2022_2025.pdf',
        size: '4.8 Mo',
        type: 'rapport',
        year: '2025',
        concours: 'CNC',
      },
    ],
  },
]

// --------------------------------------------------------------------------
// PROPS
// --------------------------------------------------------------------------

export interface PochettesWorkspaceProps {
  onBackToDashboard?: () => void
}

type WorkspaceData = { folders: PochetteFolder[]; pages: NotionPage[] }
const retiredWelcome = '### Bienvenue dans votre nouvelle Pochette !\nCommencez à ajouter vos énoncés, synthèses et formules KaTeX.'

function PochetteWorkspaceStorage({ folders, pages, setFolders, setPages }: WorkspaceData & {
  setFolders: Dispatch<SetStateAction<PochetteFolder[]>>
  setPages: Dispatch<SetStateAction<NotionPage[]>>
}) {
  const { id: userId } = useSessionUser()
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let mounted = true
    loadPochetteWorkspace<WorkspaceData>(userId).then(stored => {
      if (!mounted) return
      if (stored) {
        setFolders(current => current === INITIAL_POCHETTES ? stored.folders : current)
        setPages(current => current === INITIAL_PAGES
          ? stored.pages.map(page => {
            const { difficulty: _retired, emoji: _badge, ...sheet } = page as NotionPage & { difficulty?: unknown; emoji?: unknown }
            return sheet.contentMarkdown?.replaceAll('\r\n', '\n').trim() === retiredWelcome
              ? { ...sheet, contentMarkdown: '' } : sheet
          })
          : current)
      }
      setReady(true)
    }).catch(() => { if (mounted) setFailed(true) })
    return () => { mounted = false }
  }, [userId, setFolders, setPages])

  useEffect(() => {
    if (!ready) return
    let current = true
    savePochetteWorkspace(userId, { folders, pages }).then(
      () => { if (current) setFailed(false) },
      () => { if (current) setFailed(true) },
    )
    return () => { current = false }
  }, [ready, userId, folders, pages])

  return failed ? <p role="status" className="p-3 text-sm text-amber-800 dark:text-amber-200">Impossible d’enregistrer les fiches de la pochette dans ce navigateur.</p> : null
}

// --------------------------------------------------------------------------
// COMPONENT
// --------------------------------------------------------------------------

export function PochettesWorkspace({ onBackToDashboard }: PochettesWorkspaceProps) {
  // Navigation & View mode
  const [activeView, setActiveView] = useState<'folders' | 'workspace'>('folders')
  const [selectedFolderId, setSelectedFolderId] = useState<string>('f-maths-reduc')
  const [selectedPageId, setSelectedPageId] = useState<string>('page-1')
  const workspaceTitle = useRef<HTMLHeadingElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const returnPosition = useRef<{ folderId: string; scrollY: number }>(null)

  // Data states
  const [folders, setFolders] = useState<PochetteFolder[]>(INITIAL_POCHETTES)
  const [pages, setPages] = useState<NotionPage[]>(INITIAL_PAGES)

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState<'all' | SubjectCategory>('all')

  // Modals & Panels
  const [showNewFolderModal, setShowNewFolderModal] = useState(false)
  const [editingFolderId, setEditingFolderId] = useState<string>()

  // New folder form state
  const [newFolderTitle, setNewFolderTitle] = useState('')
  const [newFolderSubtitle, setNewFolderSubtitle] = useState('')
  const [newFolderSubject, setNewFolderSubject] = useState<SubjectCategory>('maths')
  const [newFolderColor, setNewFolderColor] = useState('#6366f1')

  const openFolderForm = (folder?: PochetteFolder) => {
    setEditingFolderId(folder?.id)
    setNewFolderTitle(folder?.title ?? '')
    setNewFolderSubtitle(folder?.subtitle ?? '')
    setNewFolderSubject(folder?.subject ?? 'maths')
    setNewFolderColor(folder?.accentColor ?? '#6366f1')
    setShowNewFolderModal(true)
  }

  const removeFolder = (folder: PochetteFolder) => {
    if (!window.confirm(`Supprimer la pochette « ${folder.title} » et ses fiches de cet espace ?`)) return
    setFolders(previous => previous.filter(item => item.id !== folder.id))
    setPages(previous => previous.filter(page => page.folderId !== folder.id))
    if (selectedFolderId === folder.id) {
      setActiveView('folders')
      setSelectedFolderId('')
      setSelectedPageId('')
    }
  }

  // Active items
  const activeFolder = folders.find(folder => folder.id === selectedFolderId)
  const showWorkspace = activeView === 'workspace' && Boolean(activeFolder)
  const pageGroups = activeFolder ? groupPochettePages(activeFolder.id, activeFolder.subfolders, pages) : []
  const folderPages = pageGroups.flatMap(group => group.pages)
  const activePage = folderPages.find(page => page.id === selectedPageId) ?? folderPages[0]

  useEffect(() => {
    if (showWorkspace) {
      workspaceTitle.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else if (returnPosition.current) {
      const { folderId, scrollY } = returnPosition.current
      document.getElementById('pochette-open-' + folderId)?.focus({ preventScroll: true })
      window.scrollTo(0, scrollY)
      returnPosition.current = null
    }
  }, [showWorkspace])

  // Filtered folders
  const filteredFolders = folders.filter((f) => {
    const matchesSubject = subjectFilter === 'all' || f.subject === subjectFilter
    const matchesSearch =
      searchQuery.trim() === '' ||
      f.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.subtitle.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesSubject && matchesSearch
  })

  const selectPage = (pageId: string, syncUrl = true) => {
    setSelectedPageId(pageId)
    if (syncUrl) updateUrlParams({ page: pageId || null }, { replace: true })
  }

  const openSheet = (pageId: string) => {
    if (pageId === activePage?.id) return
    selectPage(pageId)
    if (sheet.current && sheet.current.getBoundingClientRect().top < 96) {
      sheet.current.scrollIntoView({ block: 'start' })
    }
  }

  const handleOpenFolder = (folderId: string) => {
    returnPosition.current = { folderId, scrollY: window.scrollY }
    const firstPageId = pages.find(page => page.folderId === folderId)?.id ?? ''
    setSelectedFolderId(folderId)
    selectPage(firstPageId, false)
    setActiveView('workspace')
    updateUrlParams({ folder: folderId, page: firstPageId || null })
  }

  const handleBackToFolders = () => {
    setActiveView('folders')
    updateUrlParams({ folder: null, page: null })
  }

  useEffect(() => {
    const syncFromUrl = () => {
      const params = readSearchParams()
      const folderParam = params.get('folder')
      const pageParam = params.get('page')
      if (folderParam) {
        setSelectedFolderId(folderParam)
        if (pageParam) setSelectedPageId(pageParam)
        setActiveView('workspace')
      } else {
        setActiveView('folders')
      }
    }
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
    return () => window.removeEventListener('popstate', syncFromUrl)
  }, [])

  // Handle Create Folder
  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderTitle.trim()) return

    const subjectLabels: Record<SubjectCategory, { label: string; tag: string; gradient: string; orbs: string[] }> = {
      maths: {
        label: 'Mathématiques',
        tag: 'MATH',
        gradient: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 35%, #4338ca 70%, #1e1b4b 100%)',
        orbs: ['#818cf8', '#a855f7', '#4f46e5'],
      },
      physique: {
        label: 'Physique & Chimie',
        tag: 'PHYS',
        gradient: 'linear-gradient(135deg, #082f49 0%, #0369a1 35%, #0284c7 70%, #0c4a6e 100%)',
        orbs: ['#38bdf8', '#06b6d4', '#0284c7'],
      },
      si: {
        label: 'Sciences Industrielles',
        tag: 'SII',
        gradient: 'linear-gradient(135deg, #2e1065 0%, #581c87 35%, #7e22ce 70%, #3b0764 100%)',
        orbs: ['#a855f7', '#c084fc', '#7c3aed'],
      },
      info: {
        label: 'Informatique',
        tag: 'INFO',
        gradient: 'linear-gradient(135deg, #022c22 0%, #065f46 35%, #059669 70%, #064e3b 100%)',
        orbs: ['#34d399', '#10b981', '#059669'],
      },
      concours: {
        label: 'Concours Communs',
        tag: 'CNC',
        gradient: 'linear-gradient(135deg, #451a03 0%, #78350f 35%, #b45309 70%, #292524 100%)',
        orbs: ['#fbbf24', '#f97316', '#d97706'],
      },
    }

    const conf = subjectLabels[newFolderSubject]
    if (editingFolderId) {
      setFolders(previous => previous.map(folder => folder.id === editingFolderId ? {
        ...folder,
        title: newFolderTitle.trim(),
        subtitle: newFolderSubtitle.trim(),
        subject: newFolderSubject,
        subjectLabel: conf.label,
        accentColor: newFolderColor,
        gradient: conf.gradient,
        meshOrbs: conf.orbs,
        tag: conf.tag,
      } : folder))
      setPages(previous => previous.map(page => page.folderId === editingFolderId
        ? { ...page, subject: newFolderSubject, subjectLabel: conf.label } : page))
      setShowNewFolderModal(false)
      return
    }
    const newF: PochetteFolder = {
      id: `f-custom-${Date.now()}`,
      title: newFolderTitle.trim(),
      subtitle: newFolderSubtitle.trim() || 'Dossier personnalisé de travail',
      subject: newFolderSubject,
      subjectLabel: conf.label,
      fileCountText: '0 document • 1 fiche',
      accentColor: newFolderColor,
      gradient: conf.gradient,
      meshOrbs: conf.orbs,
      tag: conf.tag,
      createdAt: 'À l’instant',
      subfolders: [
        { id: `sub-init-${Date.now()}`, name: 'Fiches Générales' },
      ],
    }

    // Also create initial page
    const newP: NotionPage = {
      id: `page-init-${Date.now()}`,
      folderId: newF.id,
      subfolderId: newF.subfolders[0].id,
      title: `Page Initiale — ${newFolderTitle.trim()}`,

      subject: newFolderSubject,
      subjectLabel: conf.label,
      status: 'En cours',

      targetConcours: ['CNC MP/PSI'],
      updatedAt: 'À l’instant',
      contentMarkdown: '',
      latexFormulas: [],
      attachedPdfs: [],
    }

    setFolders((prev) => [newF, ...prev])
    setPages((prev) => [newP, ...prev])
    setShowNewFolderModal(false)
    setNewFolderTitle('')
    setNewFolderSubtitle('')
  }

  // Handle Add New Page in current folder
  const handleAddNewPage = () => {
    if (!activeFolder) return
    const newPage: NotionPage = {
      id: `page-${Date.now()}`,
      folderId: activeFolder.id,
      subfolderId: activePage?.subfolderId ?? activeFolder.subfolders[0]?.id ?? 'sub-gen',
      title: 'Nouvelle fiche',

      subject: activeFolder.subject,
      subjectLabel: activeFolder.subjectLabel,
      status: 'À réviser',

      targetConcours: ['CNC MP/PSI'],
      updatedAt: 'À l’instant',
      contentMarkdown: '',
      latexFormulas: [],
      attachedPdfs: [],
    }
    setPages((prev) => [newPage, ...prev])
    selectPage(newPage.id)
  }

  // Update Page Field
  const updateActivePage = (fields: Partial<NotionPage>) => {
    if (!activePage) return
    setPages((prev) =>
      prev.map((p) => (p.id === activePage.id ? { ...p, ...fields, updatedAt: 'À l’instant' } : p))
    )
  }

  return (
    <div className="flex-1 flex flex-col bg-[#f3f6fc] text-slate-800 dark:bg-[#070b14] dark:text-slate-100 font-sans selection:bg-indigo-500/30 selection:text-white transition-colors duration-200">
      <PochetteWorkspaceStorage folders={folders} pages={pages} setFolders={setFolders} setPages={setPages} />
      {/* SVG Clip Path Definitions for 3D Glass Folders */}
      <svg className="absolute h-0 w-0 overflow-hidden" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id="folder-tab-back" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.11 C 0,0.06 0.03,0.06 0.07,0.06 L 0.44,0.06 C 0.50,0.06 0.52,0 0.58,0 L 0.93,0 C 0.97,0 1,0.03 1,0.06 L 1,0.94 C 1,0.97 0.97,1 0.93,1 L 0.07,1 C 0.03,1 0,0.97 0,0.94 Z" />
          </clipPath>
          <clipPath id="folder-front-pocket" clipPathUnits="objectBoundingBox">
            <path d="M 0,0.06 C 0,0.02 0.03,0 0.07,0 L 0.42,0 C 0.48,0 0.50,0.09 0.56,0.09 L 0.93,0.09 C 0.97,0.09 1,0.13 1,0.17 L 1,0.94 C 1,0.98 0.97,1 0.93,1 L 0.07,1 C 0.03,1 0,0.98 0,0.94 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* ==================================================================== */}
      {/* VIEW A: 3D GLASS FOLDERS GRID                                        */}
      {/* ==================================================================== */}
      {!showWorkspace && (
        <div className="flex-1 flex flex-col">
          {/* Sub-Header / Action Bar */}
          <div className="border-b border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-[#0a0f1d]/80 px-6 py-8 backdrop-blur-xl">
            <div className="mx-auto max-w-7xl">
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="whitespace-nowrap rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      Espace Étudiant • Nexora CPGE
                    </span>
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                      <span className="size-2 rounded-full bg-emerald-500" />
                      <span>Stockage dans ce navigateur</span>
                    </span>
                  </div>
                  <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
                    <FolderOpen size={30} weight="fill" className="text-indigo-600 dark:text-indigo-400" />
                    <span>Mes Pochettes de Révision</span>
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                    Organisez vos fiches de cours, énoncés CNC et synthèses rédigées dans des dossiers, puis accédez à votre espace de travail.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openFolderForm()}
                    className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 to-[#3978F6] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 transition cursor-pointer"
                  >
                    <Plus size={16} weight="bold" />
                    <span>Nouvelle Pochette</span>
                  </button>
                </div>
              </div>

              {/* Filter Pills & Search Bar */}
              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                {/* Subject filter chips */}
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {[
                    { id: 'all', label: 'Toutes les pochettes', count: folders.length },
                    { id: 'maths', label: 'Mathématiques', count: folders.filter((f) => f.subject === 'maths').length },
                    { id: 'physique', label: 'Physique-Chimie', count: folders.filter((f) => f.subject === 'physique').length },
                    { id: 'si', label: 'SII', count: folders.filter((f) => f.subject === 'si').length },
                    { id: 'info', label: 'Informatique', count: folders.filter((f) => f.subject === 'info').length },
                    { id: 'concours', label: 'Concours CNC', count: folders.filter((f) => f.subject === 'concours').length },
                  ].map((tab) => {
                    const isSelected = subjectFilter === tab.id
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSubjectFilter(tab.id as typeof subjectFilter)}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold transition cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'border border-slate-200/80 bg-white/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span className={`rounded-full px-1.5 py-0.2 text-xs ${isSelected ? 'bg-black/25 text-white' : 'bg-slate-200/70 text-slate-700 dark:bg-black/20 dark:text-slate-300'}`}>
                          {tab.count}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {/* Quick Search in folders */}
                <div className="relative w-full sm:w-72">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
                    <MagnifyingGlass size={16} weight="bold" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher une pochette..."
                    className="w-full rounded-2xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3D Glass Folders Grid */}
          <div className="mx-auto max-w-7xl px-6 py-10 w-full flex-1">
            {subjectFilter === 'all' && <DepositedPochettes search={searchQuery} />}
            {filteredFolders.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 dark:border-white/10 py-16 text-center">
                <Folder size={44} weight="thin" className="text-slate-400 dark:text-slate-500" />
                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Aucune pochette trouvée</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Essayez un autre mot-clé ou créez une nouvelle pochette.</p>
                <button
                  type="button"
                  onClick={() => openFolderForm()}
                  className="mt-4 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Plus size={14} weight="bold" />
                  <span>Créer une Pochette</span>
                </button>
              </div>
            ) : (
              <div className={pochetteGrid}>
                {filteredFolders.map(folder => (
                  <PochetteCard
                    key={folder.id}
                    title={folder.title}
                    subtitle={folder.subtitle}
                    subjectLabel={folder.subjectLabel}
                    tag={folder.tag}
                    date={folder.createdAt}
                    gradient={folder.gradient}
                    meshOrbs={folder.meshOrbs}
                    coverTitle={folder.subfolders[0]?.name || 'Énoncé & Fiches'}
                    coverBadge="CNC 2025"
                    description="Synthèse rédigée avec formules KaTeX, méthode du jury et corrigés officiels."
                    formatLabel="Formules KaTeX"
                    detail={folder.fileCountText}
                    openId={'pochette-open-' + folder.id}
                    onOpen={() => handleOpenFolder(folder.id)}
                    actions={<>
                      <button type="button" aria-label={'Modifier ' + folder.title}
                        className="rounded-lg bg-white p-2 text-slate-800 shadow hover:bg-indigo-50 dark:bg-slate-800 dark:text-white"
                        onClick={event => { event.stopPropagation(); openFolderForm(folder) }}>
                        <PencilSimple size={17} />
                      </button>
                      <button type="button" aria-label={'Supprimer ' + folder.title}
                        className="rounded-lg bg-white p-2 text-red-700 shadow hover:bg-red-50 dark:bg-slate-800 dark:text-red-300"
                        onClick={event => { event.stopPropagation(); removeFolder(folder) }}>
                        <Trash size={17} />
                      </button>
                    </>}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW B: NOTION-LIKE WORKSPACE                                         */}
      {/* ==================================================================== */}
      {showWorkspace && activeFolder && (
        <section aria-label={activeFolder.title} className="flex-1 bg-slate-50 dark:bg-slate-950">
          <header className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
            <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 sm:px-8 sm:py-7">
              <button type="button" className="ui-button-secondary" onClick={handleBackToFolders}>
                <ArrowLeft size={16} aria-hidden="true" /> Mes pochettes
              </button>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{activeFolder.subjectLabel}</p>
                  <h1 ref={workspaceTitle} tabIndex={-1} className="mt-1 break-words text-2xl font-bold tracking-tight sm:text-3xl">{activeFolder.title}</h1>
                  {activeFolder.subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{activeFolder.subtitle}</p>}
                </div>
                <button type="button" className="ui-button-primary" onClick={handleAddNewPage}>
                  <Plus size={16} weight="bold" aria-hidden="true" /> Nouvelle fiche
                </button>
              </div>
            </div>
          </header>

          <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-4 sm:px-8 sm:py-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-6">
            {activePage && <>
              <label className="grid gap-1.5 text-sm font-semibold lg:hidden">
                Fiche ouverte
                <select className="block min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal dark:border-white/20 dark:bg-slate-900"
                  value={activePage.id} onChange={event => openSheet(event.target.value)}>
                  {pageGroups.map(group => <optgroup key={group.id} label={group.name}>
                    {group.pages.map(page => <option key={page.id} value={page.id}>{page.title || 'Fiche sans titre'}</option>)}
                  </optgroup>)}
                </select>
              </label>
              <nav aria-label="Fiches de la pochette" className="hidden min-w-0 self-start rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-slate-900 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
                <h2 className="px-2 py-1 text-sm font-bold">Fiches <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">{folderPages.length}</span></h2>
                {pageGroups.map(group => <div key={group.id} className="mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
                  <h3 className="flex items-center gap-2 px-2 pb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <Folder size={15} className="shrink-0" aria-hidden="true" /> {group.name}
                  </h3>
                  <ul className="space-y-0.5">
                    {group.pages.map(page => <li key={page.id}>
                      <button type="button" aria-current={page.id === activePage.id ? 'true' : undefined} onClick={() => openSheet(page.id)}
                        className="flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-slate-100 aria-[current=true]:bg-indigo-50 aria-[current=true]:font-semibold aria-[current=true]:text-indigo-800 dark:hover:bg-white/5 dark:aria-[current=true]:bg-indigo-400/15 dark:aria-[current=true]:text-indigo-200">
                        <FileText size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words">{page.title || 'Fiche sans titre'}</span>
                      </button>
                    </li>)}
                  </ul>
                </div>)}
              </nav>
            </>}

            {activePage ? <article ref={sheet} aria-label={activePage.title || 'Fiche sans titre'} className="pochette-sheet min-w-0 scroll-mt-24">
              <PochetteDocuments key={activePage.id} page={activePage} folderTitle={activeFolder.title}
                onTitle={title => updateActivePage({ title })}
                onBlocks={(blocks, resourceId) => updateActivePage({ blocks,
                  ...(resourceId ? { attachedPdfs: activePage.attachedPdfs.filter(resource => resource.id !== resourceId) } : {}) })}>
                <div className="sheet-meta">
                  <span>{activePage.subjectLabel}</span>
                  <select aria-label="Statut de révision" value={activePage.status}
                    onChange={event => updateActivePage({ status: event.target.value as PageStatus })}>
                    <option>À réviser</option><option>En cours</option><option>Maîtrisé</option><option>Validé CNC</option>
                  </select>
                  {activePage.targetConcours.length > 0 && <span>{activePage.targetConcours.join(' · ')}</span>}
                </div>
                {activePage.callout && <p className="sheet-callout">{activePage.callout}</p>}
              </PochetteDocuments>
            </article> : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 dark:border-white/20 dark:bg-slate-900 lg:col-span-2">
              <h2 className="text-lg font-semibold">Aucune fiche dans cette pochette</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Créez une fiche pour prendre des notes ou ajouter des documents.</p>
            </div>}
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* MODAL: NOUVELLE POCHETTE 3D                                          */}
      {/* ==================================================================== */}
      <AnimatePresence>
        {showNewFolderModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/20 dark:bg-[#0e1424] text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                    <FolderPlus size={20} weight="fill" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-base">{editingFolderId ? 'Modifier la pochette' : 'Créer une pochette'}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Ajoutez un dossier thématique avec fiches et documents.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateFolder} className="mt-5 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Titre du Dossier *
                  </label>
                  <input
                    type="text"
                    required
                    value={newFolderTitle}
                    onChange={(e) => setNewFolderTitle(e.target.value)}
                    placeholder="Ex: TD — Réduction de Jordan & Dunford"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Sous-titre / Thématique
                  </label>
                  <input
                    type="text"
                    value={newFolderSubtitle}
                    onChange={(e) => setNewFolderSubtitle(e.target.value)}
                    placeholder="Ex: Analyse matricielle, spectres & applications CNC"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white dark:placeholder-slate-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Matière
                    </label>
                    <select
                      value={newFolderSubject}
                      onChange={(e) => setNewFolderSubject(e.target.value as SubjectCategory)}
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-black/40 dark:text-white"
                    >
                      <option value="maths">Mathématiques</option>
                      <option value="physique">Physique-Chimie</option>
                      <option value="si">Sciences Industrielles</option>
                      <option value="info">Informatique</option>
                      <option value="concours">Concours CNC</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Couleur d’accent
                    </label>
                    <div className="flex items-center gap-2 pt-1.5">
                      {['#6366f1', '#0284c7', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewFolderColor(c)}
                          className={`size-6 rounded-full transition ${
                            newFolderColor === c ? 'ring-2 ring-indigo-500 scale-110' : 'opacity-70 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowNewFolderModal(false)}
                    className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-indigo-500 to-[#3978F6] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:brightness-110"
                  >
                    {editingFolderId ? 'Enregistrer' : 'Créer la pochette'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default PochettesWorkspace
