'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  FilePdf,
  DownloadSimple,
  Printer,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  ArrowsOut,
  ArrowsIn,
  WarningCircle,
  Star,
  CaretRight,
  Clock,
  GraduationCap,
  BookOpen,
  ArrowLeft,
  ArrowRight,
  Eye,
  CalendarCheck,
  Lightning,
  Calculator,
  Flask,
  Gear,
  TerminalWindow,
  Books,
  CheckSquare,
  FolderOpen,
  Scroll,
  Trophy,
} from '@phosphor-icons/react'
import { MathFormula } from './MathFormula'
import { PdfCourseChapterCard } from './PdfCourseChapterCard'
import dynamic from 'next/dynamic'
import { getPdfCourseChapters, pdfCourseChapters, type CourseDocument } from '@/lib/pdf-course-chapters'
import { studySubjects, useStudyDocument, type DocumentReference, type StudySubject } from '@/lib/study-activity'
import { publishedPdf } from '@/lib/published-courses'
import type { CourseExercise, CourseItem } from '@/lib/course-types'
import { CONCOURS_LIST, CONCOURS_EXAMS_DATABASE, SUBJECTS, COURSES_DATABASE } from './study/study-catalog'
import { useExercisePractice, usePublishedCourseCatalog } from './study/study-hooks'
import { ExercisePracticeCard } from './study/ExercisePracticeCard'
import { chapterMaterialPdf, type ChapterMaterial } from '@/lib/chapter-materials'
import { ChapterMaterials } from './ChapterMaterials'
import { StudyWorkDeposit } from './StudyWorkDeposit'
import { studyCorrectionLink, type StudyWorkCorrection } from '@/lib/study-work'
import { CourseLatex, PublishedSourceCredit } from './CourseLatex'
import { ThemeToggle } from './ThemeToggle'
import { NexoraLogo } from './NexoraLogo'
import { Footer } from './Footer'
import GlassFolder, { type ArtPreset } from '@/components/ui/glass-folder-cards'
import GlassmorphicFolderCards, {
  type ConcoursId,
  CONCOURS_METADATA_CONFIG,
  getSubjectFoldersForLevel,
} from '@/components/ui/glassmorphic-folder-cards'
import {
  Shield as LucideShield,
} from 'lucide-react'
import { CourseIcon, TdIcon } from '@/components/ui/nexora-icons'
import { ConcoursPdfExamViewer, type ExamViewerMode, type ConcoursExamItem } from './ConcoursPdfExamViewer'
import { CONCOURS_ANNALES_DATABASE, type ConcoursEpreuveFull } from '@/lib/concours-annales-database'
import { STUDY_SUB_KEYS, readSearchParams, updateUrlParams } from '@/lib/url-navigation'

const DeferredCoursePdfReader = dynamic(() => import('./CoursePdfReader').then(m => m.CoursePdfReader), {
  loading: () => <p role="status" className="p-6">Ouverture du document…</p>,
})

function exerciseCorrection(exercises: readonly CourseExercise[]): StudyWorkCorrection {
  return {
    links: exercises.flatMap(exercise => studyCorrectionLink(exercise.title, exercise.published?.correctionPdfUrl)).slice(0, 80),
    exercises: exercises.filter(exercise => exercise.solutionSteps.length > 0).slice(0, 80)
      .map(exercise => ({ title: exercise.title.slice(0, 240), steps: exercise.solutionSteps.slice(0, 50)
        .map(({ stepTitle, content, math }) => ({ stepTitle, content, math })) })),
  }
}

function hasChapterPart(course: CourseItem, type: ChapterMaterial['type']) {
  if (course.chapterMaterials?.some(item => item.type === type)) return true
  return type === 'COURSE'
    ? course.theorySections.length > 0 || Boolean(course.published?.pdfUrl)
    : course.exercises.length > 0
}

// Helper to style official exam papers badges and borders
function getEpreuveBadgeStyle(badge: string) {
  if (badge.startsWith('MATH')) {
    return {
      bg: 'bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
      borderAccent: 'border-t-indigo-500 dark:border-t-indigo-400',
      glow: 'hover:shadow-indigo-500/10',
      tag: 'Mathématiques',
      icon: Calculator,
    }
  }
  if (badge.startsWith('PHYS')) {
    return {
      bg: 'bg-sky-500/10 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/30',
      borderAccent: 'border-t-sky-500 dark:border-t-sky-400',
      glow: 'hover:shadow-sky-500/10',
      tag: 'Physique',
      icon: Lightning,
    }
  }
  if (badge.startsWith('CHIM')) {
    return {
      bg: 'bg-teal-500/10 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/30',
      borderAccent: 'border-t-teal-500 dark:border-t-teal-400',
      glow: 'hover:shadow-teal-500/10',
      tag: 'Chimie',
      icon: Flask,
    }
  }
  if (badge.startsWith('SI')) {
    return {
      bg: 'bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30',
      borderAccent: 'border-t-amber-500 dark:border-t-amber-400',
      glow: 'hover:shadow-amber-500/10',
      tag: 'Sciences Industrielles',
      icon: Gear,
    }
  }
  if (['ARABE', 'ANGLAIS', 'FRANÇAIS'].includes(badge)) {
    return {
      bg: 'bg-rose-500/10 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/30',
      borderAccent: 'border-t-rose-500 dark:border-t-rose-400',
      glow: 'hover:shadow-rose-500/10',
      tag: 'Langues vivantes',
      icon: Books,
    }
  }
  return {
    bg: 'bg-purple-500/10 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30',
    borderAccent: 'border-t-purple-500 dark:border-t-purple-400',
    glow: 'hover:shadow-purple-500/10',
    tag: 'Informatique',
    icon: TerminalWindow,
  }
}

// --------------------------------------------------------------------------
// MAIN MULTI-PAGE COMPONENT (NO PIPELINE)
// Page 1: 'matieres'    -> Choix de la Matière
// Page 2: 'courses'     -> Liste des Cours de la Matière choisie
// Page 3: 'cours'       -> Page dédiée du Cours (Théorie & Synthèse PDF/Interactive)
// Page 4: 'td'          -> Page dédiée des TD (Pochettes 3D Glass Folders & Exercices)
// --------------------------------------------------------------------------
export function CourseExerciseQcmDoubleMode({
  onNavigateToDashboard,
  onNavigateToContact,
  onReport,
  onNavigateToLogin,
  hideNavbar = false,
  initialSection = 'cours',
  initialConcoursId = 'cnc',
  initialSubjectId = 'maths',
  initialCourseId = 'maths-reduc',
  initialDocument,
}: {
  onNavigateToDashboard: () => void
  onNavigateToContact: () => void
  onReport?: (reference: { ref: string; title: string }) => void
  onNavigateToLogin?: () => void
  hideNavbar?: boolean
  initialSection?: 'cours' | 'annales' | 'concours' | 'matieres'
  initialConcoursId?: ConcoursId
  initialSubjectId?: 'maths' | 'physique' | 'si' | 'info'
  initialCourseId?: string
  initialDocument?: DocumentReference
}) {
  const { publishedCourses, publishedStatus, catalogCourses, reload } = usePublishedCourseCatalog(initialSection)
  const [exercisePdf, setExercisePdf] = useState<{ exercise: CourseExercise; part: 'statement' | 'correction' } | null>(null)
  const [selectedChapterPdf, setSelectedChapterPdf] = useState<ChapterMaterial | null>(null)
  const recentExercise = initialDocument?.section === 'cours'
    ? initialDocument.documentId.match(/^([\da-f-]{36})\/(statement|correction)$/)
    : null
  const recentSupplementId = initialDocument?.section === 'cours' && initialDocument.documentId.startsWith('supplement/')
    ? initialDocument.documentId.slice('supplement/'.length)
    : undefined
  const requestedPublishedCourse = initialDocument?.section === 'cours'
    ? publishedCourses.find(course => course.id === initialDocument.documentId ||
      (recentExercise && course.exercises.some(exercise => exercise.id === recentExercise[1])) ||
      (recentSupplementId && course.chapterMaterials?.some(item => item.id === recentSupplementId && item.format === 'PDF')))
    : undefined
  const requestedExercise = requestedPublishedCourse?.exercises.find(exercise => exercise.id === recentExercise?.[1])
  const requestedSupplement = requestedPublishedCourse?.chapterMaterials?.find(item => item.id === recentSupplementId)
  const requestedCourse = initialDocument?.section === 'cours' ? COURSES_DATABASE.find(course => course.id === initialDocument.documentId) : undefined
  const requestedCoursePdf = initialDocument?.section === 'cours' && !requestedCourse
    ? pdfCourseChapters.map(chapter => initialDocument.part === 'td' ? chapter.td : chapter.course)
      .find(document => document?.sourceUrl === initialDocument.documentId && document.localPdfUrl)
    : undefined
  const requestedExam = initialDocument?.section === 'annales'
    ? CONCOURS_ANNALES_DATABASE.find(exam => exam.id === initialDocument.documentId && exam.pdfUrl && (initialDocument.part !== 'correction' || exam.corrigeUrl))
    : undefined
  const requestedSubject = Object.entries(studySubjects).find(([, code]) => code === requestedCoursePdf?.subject)?.[0] as 'maths' | 'physique' | 'si' | 'info' | undefined

  // Active concours state
  const [selectedConcoursId, setSelectedConcoursId] = useState<ConcoursId>(requestedExam?.concoursId ?? initialConcoursId)

  // Level state: 'sup' (1ère Année CPGE) vs 'spe' (2ème Année CPGE)
  const [selectedLevel, setSelectedLevel] = useState<'sup' | 'spe'>(requestedCourse?.level ?? (requestedCoursePdf?.level === 'SUP' ? 'sup' : 'spe'))
  const [selectedPdfDocument, setSelectedPdfDocument] = useState<CourseDocument | null>(requestedCoursePdf ?? null)

  // Flow context: 'cours' (Cours & Exercices de cours) vs 'concours' (Annales et Concours)
  const [currentFlow, setCurrentFlow] = useState<'cours' | 'concours'>(
    initialSection === 'annales' ? 'concours' : 'cours'
  )

  // Navigation: distinct full pages
  // - In 'concours': 'concours' (5 Concours Hub) -> 'concours_detail' (Sessions & Épreuves au sein du concours) -> 'exam'
  // - In 'cours': 'niveaux' (Choix du niveau SUP / SPÉ) -> 'matieres' (4 Matières) -> 'courses' (Chapitres) -> 'cours' (Théorie) / 'td' (Exercices de cours)
  const [currentPage, setCurrentPage] = useState<
    'concours' | 'concours_detail' | 'niveaux' | 'matieres' | 'courses' | 'cours' | 'td' | 'exam'
  >(
    requestedExam ? 'exam' : requestedCoursePdf ? 'courses' : requestedCourse ? (initialDocument?.part === 'td' ? 'td' : 'cours') :
      initialSection === 'annales' ? 'concours' : 'niveaux'
  )
  const [examInitialMode, setExamInitialMode] = useState<ExamViewerMode>('normal')
  const [examInitialPart, setExamInitialPart] = useState<'enonce' | 'corrige'>(requestedExam && initialDocument?.part === 'correction' ? 'corrige' : 'enonce')
  const [selectedSessionYear, setSelectedSessionYear] = useState<number | null>(requestedExam?.year ?? null)
  const [selectedEpreuveMatiere, setSelectedEpreuveMatiere] = useState<'all' | ConcoursEpreuveFull['matiereId']>('all')
  const [selectedConcoursExam, setSelectedConcoursExam] = useState<ConcoursEpreuveFull | null>(requestedExam ?? null)
  const [examSearchFilter, setExamSearchFilter] = useState<string>('')

  function toConcoursExamItem(ep: ConcoursEpreuveFull): ConcoursExamItem {
    return {
      id: ep.id,
      concoursId: ep.concoursId,
      subjectId: ep.matiereId,
      year: ep.year,
      session: ep.sessionLabel,
      stream: ep.streams.join(' & '),
      title: ep.title,
      subtitle: ep.subtitle,
      durationHours: ep.durationHours,
      durationString: ep.durationString,
      difficultyStars: ep.difficultyStars,
      totalPages: ep.totalPages,
      institution: ep.officialHeader.institution,
      description: ep.description,
      questions: ep.questions,
      pdfUrl: ep.pdfUrl,
      corrigeUrl: ep.corrigeUrl,
    }
  }
  const selectedConcoursExamItem = useMemo(
    () => (selectedConcoursExam ? toConcoursExamItem(selectedConcoursExam) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedConcoursExam]
  )

  const [selectedSubjectId, setSelectedSubjectId] = useState<'maths' | 'physique' | 'si' | 'info'>(requestedCourse?.subjectId ?? requestedSubject ?? initialSubjectId)
  const [selectedCourseId, setSelectedCourseId] = useState<string>(requestedCourse?.id ?? initialCourseId)
  const [selectedExamId, setSelectedExamId] = useState<string>('cnc-2024-math-1')

  // Sub-mode inside "cours" page: 'interactive' | 'pdf'
  const [activeCourseMode, setActiveCourseMode] = useState<'interactive' | 'pdf'>('interactive')

  // PDF Viewer controls
  const [pdfZoom, setPdfZoom] = useState<number>(100)
  const [pdfPage, setPdfPage] = useState<number>(1)
  const [isPdfFullscreen, setIsPdfFullscreen] = useState<boolean>(false)

  const {
    unlockedHints, revealedSolutions, exerciseEvaluations, savingRating, ratingError,
    toggleHint, toggleSolution, handleEvaluation, markPdfUsed,
  } = useExercisePractice()

  // Current Concours, Subject and Course objects
  const currentConcours = CONCOURS_LIST.find((c) => c.id === selectedConcoursId) || CONCOURS_LIST[0]
  const currentConcoursMeta = CONCOURS_METADATA_CONFIG[selectedConcoursId] || CONCOURS_METADATA_CONFIG.cnc

  const currentSubject = SUBJECTS.find((s) => s.id === selectedSubjectId) || SUBJECTS[0]
  const publishedByTitle = new Map(publishedCourses
    .filter(course => course.subjectId === selectedSubjectId && course.level === selectedLevel)
    .map(course => [course.title, course]))
  const pdfChapters = getPdfCourseChapters(selectedSubjectId, selectedLevel)
  const activeSubjectCourses = catalogCourses.filter(
    (c) => c.subjectId === selectedSubjectId && (c.level || 'spe') === selectedLevel
  )

  const currentCourse =
    catalogCourses.find((c) => c.id === selectedCourseId) ||
    (requestedCourse?.id === selectedCourseId ? requestedCourse : undefined) ||
    activeSubjectCourses[0] ||
    COURSES_DATABASE[0]
  const readingCourse = currentPage === 'cours' && (activeCourseMode === 'interactive' || !currentCourse.published) &&
    (currentCourse.theorySections.length > 0 || currentCourse.chapterMaterials?.some(item => item.type === 'COURSE' && item.format === 'LATEX'))
  const readingTd = currentPage === 'td' && !exercisePdf &&
    (currentCourse.exercises.length > 0 || currentCourse.chapterMaterials?.some(item => item.type === 'TD' && item.format === 'LATEX'))
  useStudyDocument({
    section: 'cours', documentId: currentCourse.id, part: currentPage === 'td' ? 'td' : 'course',
    title: currentCourse.title, subjectCode: studySubjects[currentCourse.subjectId],
  }, !selectedChapterPdf && Boolean(readingCourse || readingTd))

  // Exams for Annales flow
  const subjectExams = CONCOURS_EXAMS_DATABASE.filter(
    (e) => e.concoursId === selectedConcoursId && e.subjectId === selectedSubjectId
  )
  const activeSubjectExams = subjectExams.length > 0
    ? subjectExams
    : CONCOURS_EXAMS_DATABASE.filter((e) => e.concoursId === selectedConcoursId)

  const currentExam =
    CONCOURS_EXAMS_DATABASE.find((e) => e.id === selectedExamId) ||
    activeSubjectExams[0] ||
    CONCOURS_EXAMS_DATABASE[0]

  const syncCourseStateFromUrl = () => {
    const params = readSearchParams()
    const tab = params.get('tab')
    const view = params.get('view')
    if (initialSection === 'annales' || tab === 'annales') {
      setCurrentFlow('concours')
      const concoursParam = params.get('concours') as ConcoursId | null
      if (concoursParam && CONCOURS_LIST.some(c => c.id === concoursParam)) {
        setSelectedConcoursId(concoursParam)
      }
      const yearParam = params.get('year')
      setSelectedSessionYear(yearParam && /^\d{4}$/.test(yearParam) ? Number(yearParam) : null)
      const examParam = params.get('exam')
      if (view === 'exam' && examParam) {
        const foundExam = CONCOURS_ANNALES_DATABASE.find(ep => ep.id === examParam)
        if (foundExam) {
          setSelectedConcoursId(foundExam.concoursId)
          setSelectedConcoursExam(foundExam)
          setExamInitialMode(params.get('mode') === 'concours' ? 'concours' : 'normal')
          setExamInitialPart(params.get('part') === 'corrige' ? 'corrige' : 'enonce')
          setCurrentPage('exam')
          return
        }
      }
      setSelectedConcoursExam(null)
      setCurrentPage(view === 'concours_detail' ? 'concours_detail' : 'concours')
      return
    }

    setCurrentFlow('cours')
    const levelParam = params.get('level')
    const nextLevel: 'sup' | 'spe' = levelParam === 'sup' ? 'sup' : 'spe'
    if (levelParam === 'sup' || levelParam === 'spe') setSelectedLevel(nextLevel)

    const subjectParam = params.get('subject')
    const validSubject = subjectParam && ['maths', 'physique', 'si', 'info'].includes(subjectParam)
      ? (subjectParam as 'maths' | 'physique' | 'si' | 'info')
      : undefined
    if (validSubject) setSelectedSubjectId(validSubject)

    const pdfParam = params.get('pdf')
    if (pdfParam) {
      const foundPdf = pdfCourseChapters
        .flatMap(chapter => [chapter.course, chapter.td])
        .find(doc => doc?.sourceUrl === pdfParam && doc.localPdfUrl)
      if (foundPdf) {
        setSelectedPdfDocument(foundPdf)
        setSelectedChapterPdf(null)
        setExercisePdf(null)
        setCurrentPage('courses')
        return
      }
    }
    setSelectedPdfDocument(null)

    const courseParam = params.get('course')
    if ((view === 'cours' || view === 'td') && courseParam) {
      const foundCourse = catalogCourses.find(c => c.id === courseParam)
      if (foundCourse) {
        setSelectedCourseId(foundCourse.id)
        setSelectedSubjectId(foundCourse.subjectId)
        setSelectedLevel(foundCourse.level ?? 'spe')
        const matParam = params.get('mat')
        const exParam = params.get('ex')
        const exPartParam = params.get('exPart') === 'correction' ? 'correction' : 'statement'
        const foundMat = matParam ? foundCourse.chapterMaterials?.find(m => m.id === matParam) ?? null : null
        const foundEx = exParam ? foundCourse.exercises.find(e => e.id === exParam) : undefined
        setSelectedChapterPdf(foundMat)
        setExercisePdf(foundEx ? { exercise: foundEx, part: exPartParam } : null)
        setCurrentPage(view)
        return
      }
      // Keep the requested courseId while publishedCourses finishes loading
      setSelectedCourseId(courseParam)
      setCurrentPage(view)
      return
    }

    setSelectedChapterPdf(null)
    setExercisePdf(null)
    if (view === 'courses') setCurrentPage('courses')
    else if (view === 'matieres') setCurrentPage('matieres')
    else setCurrentPage('niveaux')
  }

  useEffect(() => {
    if (requestedCourse || requestedCoursePdf || requestedExam || requestedPublishedCourse) return
    syncCourseStateFromUrl()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection, publishedCourses])

  useEffect(() => {
    const onPopState = () => {
      syncCourseStateFromUrl()
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSection, catalogCourses])

  useEffect(() => {
    if (requestedExam) {
      updateUrlParams(
        {
          tab: 'annales',
          view: 'exam',
          concours: requestedExam.concoursId,
          exam: requestedExam.id,
          part: initialDocument?.part === 'correction' ? 'corrige' : 'enonce',
          mode: 'normal',
        },
        { replace: true, clearKeys: STUDY_SUB_KEYS },
      )
    } else if (requestedCoursePdf) {
      updateUrlParams(
        {
          tab: 'cours',
          view: 'courses',
          level: requestedCoursePdf.level === 'SUP' ? 'sup' : 'spe',
          subject: requestedSubject ?? selectedSubjectId,
          pdf: requestedCoursePdf.sourceUrl,
        },
        { replace: true, clearKeys: STUDY_SUB_KEYS },
      )
    } else if (requestedCourse) {
      updateUrlParams(
        {
          tab: 'cours',
          view: initialDocument?.part === 'td' ? 'td' : 'cours',
          level: requestedCourse.level ?? 'spe',
          subject: requestedCourse.subjectId,
          course: requestedCourse.id,
        },
        { replace: true, clearKeys: STUDY_SUB_KEYS },
      )
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedExam, requestedCoursePdf, requestedCourse])

  const requestedExercisePart = recentExercise?.[2] === 'correction' ? 'correction' : 'statement'
  useEffect(() => {
    if (!requestedPublishedCourse) return
    setSelectedCourseId(requestedPublishedCourse.id)
    setSelectedSubjectId(requestedPublishedCourse.subjectId)
    setSelectedLevel(requestedPublishedCourse.level ?? 'spe')
    const part = requestedSupplement ? (requestedSupplement.type === 'TD' ? 'td' : 'course') : initialDocument?.part
    const nextView = part === 'td' ? 'td' : 'cours'
    setCurrentPage(nextView)
    setActiveCourseMode('interactive')
    setSelectedChapterPdf(requestedSupplement ?? null)
    if (requestedExercise) {
      setExercisePdf({ exercise: requestedExercise, part: requestedExercisePart })
      markPdfUsed(requestedExercise.id)
    }
    updateUrlParams(
      {
        tab: 'cours',
        view: nextView,
        level: requestedPublishedCourse.level ?? 'spe',
        subject: requestedPublishedCourse.subjectId,
        course: requestedPublishedCourse.id,
        mat: requestedSupplement?.id ?? null,
        ex: requestedExercise?.id ?? null,
        exPart: requestedExercise ? requestedExercisePart : null,
      },
      { replace: true, clearKeys: STUDY_SUB_KEYS },
    )
  }, [initialDocument?.part, requestedPublishedCourse, requestedExercise, requestedExercisePart, requestedSupplement])

  // Navigation handlers (URL-synchronized for full browser Back/Forward support)
  const navigateToSectionPage = (page: 'niveaux' | 'matieres' | 'courses' | 'concours' | 'concours_detail') => {
    setSelectedPdfDocument(null)
    setSelectedChapterPdf(null)
    setExercisePdf(null)
    setSelectedConcoursExam(null)
    setCurrentPage(page)
    if (page === 'niveaux') {
      updateUrlParams({ tab: 'cours' }, { clearKeys: STUDY_SUB_KEYS })
    } else if (page === 'matieres') {
      updateUrlParams({ tab: 'cours', view: 'matieres', level: selectedLevel }, { clearKeys: STUDY_SUB_KEYS })
    } else if (page === 'courses') {
      updateUrlParams(
        { tab: 'cours', view: 'courses', level: selectedLevel, subject: selectedSubjectId },
        { clearKeys: STUDY_SUB_KEYS },
      )
    } else if (page === 'concours') {
      updateUrlParams({ tab: 'annales' }, { clearKeys: STUDY_SUB_KEYS })
    } else if (page === 'concours_detail') {
      updateUrlParams(
        { tab: 'annales', view: 'concours_detail', concours: selectedConcoursId, year: selectedSessionYear ? String(selectedSessionYear) : null },
        { clearKeys: STUDY_SUB_KEYS },
      )
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSelectLevel = (level: 'sup' | 'spe') => {
    setSelectedLevel(level)
    const firstCourse = catalogCourses.find(
      (c) => c.subjectId === selectedSubjectId && (c.level || 'spe') === level
    )
    if (firstCourse) setSelectedCourseId(firstCourse.id)
    if (currentPage === 'matieres' || currentPage === 'courses') {
      updateUrlParams({ level }, { replace: true })
    }
  }

  const handleChooseLevelAndEnterMatieres = (level: 'sup' | 'spe') => {
    setSelectedLevel(level)
    const firstCourse = catalogCourses.find(
      (c) => c.subjectId === selectedSubjectId && (c.level || 'spe') === level
    )
    if (firstCourse) setSelectedCourseId(firstCourse.id)
    setCurrentPage('matieres')
    updateUrlParams({ tab: 'cours', view: 'matieres', level }, { clearKeys: STUDY_SUB_KEYS })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSelectConcours = (concoursId: ConcoursId) => {
    setSelectedConcoursId(concoursId)
    setSelectedSessionYear(null)
    setCurrentPage('concours_detail')
    updateUrlParams({ tab: 'annales', view: 'concours_detail', concours: concoursId }, { clearKeys: STUDY_SUB_KEYS })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenConcoursExam = (ep: ConcoursEpreuveFull, mode: ExamViewerMode) => {
    setSelectedConcoursExam(ep)
    setExamInitialMode(mode)
    setExamInitialPart('enonce')
    setCurrentPage('exam')
    updateUrlParams(
      { tab: 'annales', view: 'exam', concours: ep.concoursId, exam: ep.id, part: 'enonce', mode },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenSubjectCourses = (subjectId: 'maths' | 'physique' | 'si' | 'info') => {
    setSelectedPdfDocument(null)
    setSelectedSubjectId(subjectId)
    const firstCourse = catalogCourses.find(
      (c) => c.subjectId === subjectId && (c.level || 'spe') === selectedLevel
    )
    if (firstCourse) setSelectedCourseId(firstCourse.id)
    const firstExam = CONCOURS_EXAMS_DATABASE.find(
      (e) => e.subjectId === subjectId && e.concoursId === selectedConcoursId
    )
    if (firstExam) setSelectedExamId(firstExam.id)
    setCurrentPage('courses')
    updateUrlParams(
      { tab: 'cours', view: 'courses', level: selectedLevel, subject: subjectId },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenCoursePart = (courseId: string, part: 'cours' | 'td') => {
    setSelectedCourseId(courseId)
    setCurrentPage(part)
    setActiveCourseMode('interactive')
    setExercisePdf(null)
    setSelectedChapterPdf(null)
    setPdfPage(1)
    updateUrlParams(
      { tab: 'cours', view: part, level: selectedLevel, subject: selectedSubjectId, course: courseId },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const openPdfDocument = (document: CourseDocument) => {
    setSelectedPdfDocument(document)
    updateUrlParams(
      { tab: 'cours', view: 'courses', level: selectedLevel, subject: selectedSubjectId, pdf: document.sourceUrl },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const closePdfDocument = () => {
    setSelectedPdfDocument(null)
    updateUrlParams(
      { tab: 'cours', view: 'courses', level: selectedLevel, subject: selectedSubjectId },
      { clearKeys: STUDY_SUB_KEYS },
    )
  }

  function openChapterPdf(item: ChapterMaterial) {
    setSelectedChapterPdf(item)
    updateUrlParams(
      { tab: 'cours', view: currentPage === 'td' ? 'td' : 'cours', level: selectedLevel, subject: selectedSubjectId, course: currentCourse.id, mat: item.id },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function closeChapterPdf() {
    setSelectedChapterPdf(null)
    updateUrlParams(
      { tab: 'cours', view: currentPage === 'td' ? 'td' : 'cours', level: selectedLevel, subject: selectedSubjectId, course: currentCourse.id },
      { clearKeys: STUDY_SUB_KEYS },
    )
  }

  function openExercisePdf(exercise: CourseExercise, part: 'statement' | 'correction') {
    setExercisePdf({ exercise, part })
    markPdfUsed(exercise.id)
    updateUrlParams(
      { tab: 'cours', view: 'td', level: selectedLevel, subject: selectedSubjectId, course: currentCourse.id, ex: exercise.id, exPart: part },
      { clearKeys: STUDY_SUB_KEYS },
    )
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function closeExercisePdf() {
    const returnId = exercisePdf?.exercise.id
    setExercisePdf(null)
    updateUrlParams(
      { tab: 'cours', view: 'td', level: selectedLevel, subject: selectedSubjectId, course: currentCourse.id },
      { clearKeys: STUDY_SUB_KEYS },
    )
    if (returnId) {
      requestAnimationFrame(() => document.getElementById(returnId)?.focus())
    }
  }
  const exercisePdfUrl = exercisePdf?.part === 'statement'
    ? exercisePdf.exercise.published?.statementPdfUrl
    : exercisePdf?.exercise.published?.correctionPdfUrl
  const exercisePdfTitle = exercisePdf && `${exercisePdf.exercise.title} · ${exercisePdf.part === 'statement' ? 'Énoncé' : 'Corrigé'}`

  return (
    <div className="learning-shell study-shell min-h-screen bg-transparent text-[#172033] dark:text-[#eaf2ff]">
      {initialDocument?.section === 'cours' && publishedStatus === 'loading' && !requestedCourse && !requestedCoursePdf && (
        <p role="status" className="mx-auto max-w-[1440px] px-5 pt-5">Ouverture du document…</p>
      )}
      {initialDocument && !requestedCourse && !requestedCoursePdf && !requestedExam && !requestedPublishedCourse &&
        (initialDocument.section === 'annales' || publishedStatus === 'ready') && (
        <p role="status" className="mx-auto max-w-[1440px] px-5 pt-5">Ce document n’est plus disponible dans le catalogue.</p>
      )}
      {initialSection === 'cours' && publishedStatus === 'error' && (
        <p role="alert" className="mx-auto max-w-[1440px] px-5 pt-5">
          Les cours publiés sont momentanément indisponibles. <button className="underline" onClick={reload}>Réessayer</button>
        </p>
      )}
      

      {/* Standalone Header if needed */}
      {!hideNavbar && (
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 text-[#101b33] shadow-[0_4px_20px_rgba(0,0,0,0.04)] backdrop-blur-xl dark:border-white/10 dark:bg-[#101b33] dark:text-white dark:shadow-[0_8px_24px_rgba(16,27,51,.12)]">
          <div className="mx-auto flex min-h-[72px] max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={onNavigateToDashboard}
              className="flex items-center gap-2.5 transition hover:opacity-90"
              title="Retour au Tableau de bord"
            >
              <NexoraLogo size={34} showText />
            </button>
            <div className="flex shrink-0 items-center gap-3">
              <ThemeToggle />
            </div>
          </div>
        </header>
      )}

      {/* ====================================================================== */}
      {/* PAGE 0 : PORTAIL PRINCIPAL DES 5 GRANDS CONCOURS CPGE                  */}
      {/* ====================================================================== */}
      {currentPage === 'concours' && (() => {
        return (
          <main className="relative mx-auto max-w-[1580px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
            {/* Header with Switch to Cours */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3978F6]/30 bg-[#3978F6]/10 px-3 py-1 font-mono text-xs font-bold text-[#2866dc] dark:text-[#8db5ff]">
                  <GraduationCap size={15} weight="bold" />
                  <span>ANNALES OFFICIELLES CPGE</span>
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Les 5 Grandes Maisons de Concours d’Ingénieurs
                </span>
              </div>

              {/* Quick switch to Cours & TD */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFlow('cours')
                    setCurrentPage('niveaux')
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-bold text-[#2866dc] transition hover:bg-blue-500/20 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-[#8db5ff]"
                >
                  <BookOpen size={15} weight="bold" />
                  <span>Accéder aux Cours & TD (SUP & SPÉ)</span>
                  <ArrowRight size={13} weight="bold" />
                </button>
              </div>
            </div>

            {/* Portal Title & Hero Intro */}
            <div className="mb-8">
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#172033] dark:text-white">
                Portail des Grands Concours d'Ingénieurs
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
                Sélectionnez un concours ci-dessous pour entrer dans son espace dédié, explorer ses <strong>sessions d'annales officielles</strong> (2024, 2023, 2022...) et lancer les épreuves en <strong>Double Mode</strong> (Visionnage Normal ou Mode Concours sous surveillance 4h).
              </p>
            </div>

            {/* The 5 Concours Entrance Cards (Grid) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
              {CONCOURS_LIST.map((concours) => {
                const epreuves = CONCOURS_ANNALES_DATABASE.filter((ep) => ep.concoursId === concours.id)
                const years = Array.from(new Set(epreuves.map((ep) => ep.year))).sort((a, b) => b - a)

                return (
                  <div
                    key={concours.id}
                    className="group relative flex flex-col justify-between rounded-3xl p-6 sm:p-7 transition-all duration-300 border border-slate-200/90 bg-white/80 shadow-md hover:shadow-2xl hover:border-[#3978F6]/60 dark:border-white/10 dark:bg-[#101b33]/80 backdrop-blur-md"
                  >
                    <div>
                      {/* Top Bar with School Logo and Country Pill */}
                      <div className="flex items-center justify-between mb-4">
                        <div
                          className={`flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-sm border border-slate-200/90 transition-transform duration-300 group-hover:scale-105 dark:bg-white/95 ${concours.logoBorderDark} ${concours.logoDarkGlow}`}
                        >
                          <img
                            src={concours.logoUrl}
                            alt={concours.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold uppercase ${concours.badgeBg}`}>
                          {concours.country}
                        </span>
                      </div>

                      {/* Concours Name & Stream */}
                      <span className="font-mono text-xs font-bold uppercase text-[#3978F6] dark:text-[#7ba9ff]">
                        {concours.shortName} • {concours.streams}
                      </span>
                      <h3 className="mt-1 text-xl font-bold text-[#172033] dark:text-white group-hover:text-[#3978F6] dark:group-hover:text-[#7ba9ff] transition-colors leading-snug">
                        {concours.name}
                      </h3>

                      <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {concours.description}
                      </p>

                      <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-700 dark:text-slate-300">Écoles cibles :</strong> {concours.targetSchools}
                      </div>

                      {/* Stats Badges */}
                      <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-white/10 font-mono text-xs">
                        <span className="rounded-lg bg-slate-100 dark:bg-white/5 px-2.5 py-1 font-bold text-slate-700 dark:text-slate-300">
                          {years.length} sessions (
                          {years.length > 5 ? `${years[years.length - 1]} → ${years[0]}` : years.join(', ')})
                        </span>
                        <span className="rounded-lg bg-blue-500/10 px-2.5 py-1 font-bold text-[#2866dc] dark:text-[#8db5ff]">
                          {epreuves.length} épreuves officielles
                        </span>
                      </div>
                    </div>

                    {/* Entrance Button */}
                    <button
                      type="button"
                      onClick={() => handleSelectConcours(concours.id)}
                      className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#3978F6] to-[#2563eb] px-4 py-3 text-xs font-bold text-white shadow-md transition hover:brightness-110 active:scale-95"
                    >
                      <span>Entrer dans les Annales {concours.shortName}</span>
                      <ArrowRight size={14} weight="bold" />
                    </button>
                  </div>
                )
              })}
            </div>
          </main>
        )
      })()}

      {/* ====================================================================== */}
      {/* PAGE 0.5 : AU SEIN DU CONCOURS SÉLECTIONNÉ (SESSIONS & ÉPREUVES)        */}
      {/* ====================================================================== */}
      {currentPage === 'concours_detail' && (() => {
        const currentConcoursEpreuves = CONCOURS_ANNALES_DATABASE.filter(
          (ep) => ep.concoursId === selectedConcoursId
        )
        const distinctYears = Array.from(
          new Set(currentConcoursEpreuves.map((ep) => ep.year))
        ).sort((a, b) => b - a)

        const activeSessionEpreuves =
          selectedSessionYear !== null
            ? currentConcoursEpreuves.filter((ep) => {
                if (ep.year !== selectedSessionYear) return false
                if (selectedEpreuveMatiere !== 'all' && ep.matiereId !== selectedEpreuveMatiere) return false
                if (examSearchFilter.trim()) {
                  const q = examSearchFilter.toLowerCase()
                  const matchTitle = ep.title.toLowerCase().includes(q)
                  const matchBadge = ep.epreuveBadge.toLowerCase().includes(q)
                  const matchTopic = ep.keyTopics.some((t) => t.toLowerCase().includes(q))
                  if (!matchTitle && !matchBadge && !matchTopic) return false
                }
                return true
              })
            : []

        return (
          <main className="relative mx-auto max-w-[1580px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
            {/* Top Bar with Return to All Concours & Quick Switcher */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateToSectionPage('concours')}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
                >
                  <ArrowLeft size={14} weight="bold" />
                  <span>Tous les Concours</span>
                </button>

                <nav className="flex items-center gap-1.5 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                  <button
                    type="button"
                    onClick={() => navigateToSectionPage('concours')}
                    className="hover:text-[#3978F6]"
                  >
                    Concours CPGE
                  </button>
                  <CaretRight size={12} weight="bold" />
                  <span className="font-bold text-[#172033] dark:text-white">{currentConcours.shortName}</span>
                  <CaretRight size={12} weight="bold" />
                  <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">Sessions & Épreuves</span>
                </nav>
              </div>

              {/* Quick Switcher Between the 5 Concours */}
              <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-1 text-xs dark:border-white/10 dark:bg-[#101f3c]">
                {CONCOURS_LIST.map((c) => {
                  const isActive = c.id === selectedConcoursId
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectConcours(c.id)}
                      className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-bold transition whitespace-nowrap text-xs ${
                        isActive
                          ? 'bg-white text-[#3978F6] shadow-sm dark:bg-[#1a2f55] dark:text-white'
                          : 'text-slate-600 hover:text-black dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-white p-0.5 overflow-hidden shadow-2xs dark:bg-white/95">
                        <img src={c.logoUrl} alt="" className="h-full w-full object-contain" />
                      </div>
                      <span>{c.shortName}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Selected Concours Overview Hero Banner */}
            <div className="mb-8 overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-br from-white/95 via-slate-50/80 to-blue-50/40 p-6 shadow-md backdrop-blur-md dark:border-white/10 dark:bg-gradient-to-br dark:from-[#101f3c] dark:via-[#0c172d] dark:to-[#081020] sm:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-col sm:flex-row sm:items-start gap-5 max-w-3xl">
                  {/* Large Official Concours Logo */}
                  <div
                    className={`flex size-18 sm:size-20 shrink-0 items-center justify-center rounded-2xl bg-white p-2.5 shadow-md border border-slate-200/90 dark:bg-white/95 ${currentConcours.logoBorderDark} ${currentConcours.logoDarkGlow}`}
                  >
                    <img
                      src={currentConcours.logoUrl}
                      alt={currentConcours.name}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2.5 mb-2">
                      <span className="rounded-full bg-blue-500/15 px-3 py-0.5 font-mono text-xs font-bold text-blue-700 dark:text-blue-300 border border-blue-500/30">
                        {currentConcours.shortName} • {currentConcours.country}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Filières : {currentConcours.streams}
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-white">
                      Annales Officielles — {currentConcours.name}
                    </h1>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {currentConcours.description}
                    </p>
                    <p className="mt-2 text-[11.5px] text-slate-500 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">Écoles intégrées :</strong> {currentConcours.targetSchools}
                    </p>
                  </div>
                </div>

                {/* Quick stats badges */}
                <div className="flex shrink-0 flex-wrap gap-3 sm:flex-nowrap">
                  <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 text-center shadow-xs dark:border-white/10 dark:bg-white/5 min-w-[110px]">
                    <span className="block font-mono text-xl font-bold text-[#3978F6] dark:text-[#7ba9ff]">
                      {distinctYears.length}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Sessions
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 text-center shadow-xs dark:border-white/10 dark:bg-white/5 min-w-[110px]">
                    <span className="block font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                      {currentConcoursEpreuves.length}
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Épreuves
                    </span>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 text-center shadow-xs dark:border-white/10 dark:bg-white/5 min-w-[110px]">
                    <span className="block font-mono text-xl font-bold text-purple-600 dark:text-purple-400">
                      2 Modes
                    </span>
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Libre / Concours
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* IF NO SESSION SELECTED: DISPLAY SESSIONS AS INTERACTIVE BUTTONS/CARDS */}
            {selectedSessionYear === null ? (
              <section className="space-y-6">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-0.5 font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                      <CalendarCheck size={14} weight="bold" />
                      <span>SESSIONS DU CONCOURS {currentConcours.shortName}</span>
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {distinctYears.length} sessions d'annales officielles
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-white">
                    Sélectionnez une Session d'Épreuves
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    Chaque bouton ci-dessous ouvre l'ensemble des épreuves officielles (Maths, Physique, SI, Informatique) de la session sélectionnée.
                  </p>
                </div>

                {/* Grid of Session Buttons */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {distinctYears.map((yr) => {
                    const yearEpreuves = currentConcoursEpreuves.filter((ep) => ep.year === yr)

                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setSelectedSessionYear(yr)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                        className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 bg-white/90 p-7 text-left shadow-md backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:border-[#3978F6] hover:shadow-xl dark:border-white/10 dark:bg-[#101b33]/80 dark:hover:border-blue-400 cursor-pointer"
                      >
                        {/* Top subtle accent gradient line */}
                        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#3978F6] via-sky-400 to-indigo-600 opacity-80 group-hover:opacity-100 transition-opacity" />

                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3 py-1 font-mono text-xs font-bold text-blue-700 dark:text-blue-300 border border-blue-500/30">
                              <CalendarCheck size={15} weight="bold" />
                              <span>SESSION {yr}</span>
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                              {currentConcours.shortName}
                            </span>
                          </div>

                          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white group-hover:text-[#3978F6] dark:group-hover:text-[#7ba9ff] transition-colors">
                            Session Officielle {yr}
                          </h3>
                          <p className="mt-1 font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                            Filières {currentConcours.streams}
                          </p>

                          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            Épreuves écrites officielles posées au concours {currentConcours.name} lors de la session {yr}, avec barèmes et simulation chronométrée.
                          </p>

                          {/* Matières pills in this session */}
                          <div className="mt-5 flex flex-wrap gap-1.5">
                            {yearEpreuves.map((ep) => (
                              <span
                                key={ep.id}
                                className="rounded-lg border border-slate-200/90 bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                              >
                                {ep.epreuveBadge}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Bottom Action Area */}
                        <div className="mt-7 pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                            {yearEpreuves.length} épreuves officielles
                          </span>
                          <div className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3978F6] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-sm transition-all group-hover:shadow-md group-hover:brightness-110">
                            <span>Voir les épreuves {yr}</span>
                            <ArrowRight size={13} weight="bold" className="transition-transform group-hover:translate-x-1" />
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>
            ) : (
              /* IF A SESSION IS SELECTED: DISPLAY THE ÉPREUVES OF THIS SESSION WITH SESSION BUTTONS AT THE TOP */
              <div className="space-y-8 animate-in fade-in duration-200">
                {/* Session Navigation Bar & Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-[#101b33]/60">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSessionYear(null)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
                    >
                      <ArrowLeft size={14} weight="bold" />
                      <span>Changer de Session</span>
                    </button>

                    <nav className="flex items-center gap-1.5 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                      <button
                        type="button"
                        onClick={() => setSelectedSessionYear(null)}
                        className="hover:text-[#3978F6]"
                      >
                        Sessions {currentConcours.shortName}
                      </button>
                      <CaretRight size={12} weight="bold" />
                      <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">
                        Session {selectedSessionYear}
                      </span>
                      <CaretRight size={12} weight="bold" />
                      <span className="font-bold text-[#172033] dark:text-white">Épreuves</span>
                    </nav>
                  </div>

                  {/* Buttons for each Session to switch directly */}
                  <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-1 text-xs dark:border-white/10 dark:bg-[#101f3c]">
                    <span className="px-2 font-mono text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                      Session :
                    </span>
                    {distinctYears.map((yr) => {
                      const isActive = selectedSessionYear === yr
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => setSelectedSessionYear(yr)}
                          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 font-mono text-xs font-bold transition whitespace-nowrap ${
                            isActive
                              ? 'bg-[#3978F6] text-white shadow-xs'
                              : 'text-slate-600 hover:text-black dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          <CalendarCheck size={13} weight={isActive ? 'fill' : 'bold'} />
                          <span>Session {yr}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Active Session Title Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="rounded-full bg-blue-500/15 px-3 py-0.5 font-mono text-xs font-bold text-blue-700 dark:text-blue-300 border border-blue-500/30">
                        {currentConcours.shortName} • Session {selectedSessionYear}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Filières {currentConcours.streams}
                      </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-white">
                      Épreuves Officielles — Session {selectedSessionYear}
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Consultez les sujets en <strong>Visionnage Normal</strong> (zoom, corrigés pas à pas) ou lancez le <strong>Mode Concours</strong> sous conditions officielles.
                    </p>
                  </div>

                  <span className="rounded-xl border border-slate-200 bg-white/80 px-3.5 py-1.5 font-mono text-xs font-bold text-slate-700 shadow-xs dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                    {activeSessionEpreuves.length} épreuve(s) officielle(s)
                  </span>
                </div>

                {/* Filter by Matière & Search bar */}
                <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-xs backdrop-blur-md dark:border-white/10 dark:bg-[#101b33]/60">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    {/* Matière Filter Pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mr-1">
                        Matière :
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedEpreuveMatiere('all')}
                        className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                          selectedEpreuveMatiere === 'all'
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                        }`}
                      >
                        Toutes les épreuves
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEpreuveMatiere('maths')}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold transition ${
                          selectedEpreuveMatiere === 'maths'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300'
                        }`}
                      >
                        <Calculator size={13} weight="bold" />
                        <span>Mathématiques (Maths 1 & 2)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEpreuveMatiere('physique')}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold transition ${
                          selectedEpreuveMatiere === 'physique'
                            ? 'bg-sky-600 text-white shadow-xs'
                            : 'bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-500/10 dark:text-sky-300'
                        }`}
                      >
                        <Lightning size={13} weight="bold" />
                        <span>Physique & Chimie</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEpreuveMatiere('si')}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold transition ${
                          selectedEpreuveMatiere === 'si'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300'
                        }`}
                      >
                        <Gear size={13} weight="bold" />
                        <span>Sciences Industrielles (SI)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEpreuveMatiere('info')}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold transition ${
                          selectedEpreuveMatiere === 'info'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-500/10 dark:text-purple-300'
                        }`}
                      >
                        <TerminalWindow size={13} weight="bold" />
                        <span>Informatique</span>
                      </button>
                      {currentConcoursEpreuves.some((ep) => ep.matiereId === 'langues') && (
                        <button
                          type="button"
                          onClick={() => setSelectedEpreuveMatiere('langues')}
                          className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold transition ${
                            selectedEpreuveMatiere === 'langues'
                              ? 'bg-rose-600 text-white shadow-xs'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300'
                          }`}
                        >
                          <Books size={13} weight="bold" />
                          <span>Langues vivantes</span>
                        </button>
                      )}
                    </div>

                    {/* Search input */}
                    <div className="relative min-w-[240px] max-w-sm">
                      <input
                        type="text"
                        value={examSearchFilter}
                        onChange={(e) => setExamSearchFilter(e.target.value)}
                        placeholder="Filtrer par thème, mot-clé..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 shadow-xs focus:border-[#3978F6] focus:outline-hidden dark:border-white/10 dark:bg-[#122240] dark:text-white dark:placeholder-slate-500"
                      />
                      {examSearchFilter && (
                        <button
                          type="button"
                          onClick={() => setExamSearchFilter('')}
                          className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-white"
                        >
                          <span className="font-bold text-xs">×</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Responsive Grid of Epreuves for the selected session */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {activeSessionEpreuves.map((ep) => {
                        const styleMeta = getEpreuveBadgeStyle(ep.epreuveBadge)
                        const IconEpreuve = styleMeta.icon

                        return (
                          <div
                            key={ep.id}
                            className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 bg-white/85 p-6 shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl dark:border-white/10 dark:bg-[#101b33]/80 ${styleMeta.borderAccent} border-t-4`}
                          >
                            {/* Card Top: Epreuve Badge, Filières, Duration */}
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-xs font-bold tracking-wide ${styleMeta.bg}`}
                                  >
                                    <IconEpreuve size={14} weight="bold" />
                                    <span>{ep.epreuveBadge}</span>
                                  </span>
                                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                                    {ep.streams.join(' • ')}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                                    <Clock size={12} weight="bold" />
                                    <span>{ep.durationHours}h00</span>
                                  </span>
                                  <div className="flex text-amber-500 text-xs" title={`Difficulté : ${ep.difficultyStars}/5`}>
                                    {Array.from({ length: ep.difficultyStars }).map((_, i) => (
                                      <Star key={i} size={11} weight="fill" />
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Title & Subtitle */}
                              <div className="mt-4">
                                <h3 className="text-base font-bold leading-snug text-[#172033] transition group-hover:text-[#3978F6] dark:text-white dark:group-hover:text-[#7ba9ff]">
                                  {ep.title}
                                </h3>
                                <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                  {ep.subtitle}
                                </p>
                              </div>

                              {/* Description summary */}
                              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
                                {ep.description}
                              </p>

                              {/* Key Topics tags */}
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {ep.keyTopics.map((topic, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:border-white/5 dark:bg-white/5 dark:text-slate-400"
                                  >
                                    #{topic}
                                  </span>
                                ))}
                              </div>

                              {/* Coefficients & Question Stats */}
                              <div className="mt-4 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-white/5 dark:bg-white/5">
                                {!ep.pdfUrl && (
                                  <div className="flex items-center justify-between font-mono text-slate-600 dark:text-slate-300">
                                    <span>Coefficients :</span>
                                    <span className="font-bold text-slate-800 dark:text-white">
                                      MP: {ep.coeffMP ?? '-'} • PSI: {ep.coeffPSI ?? '-'} • TSI: {ep.coeffTSI ?? '-'}
                                    </span>
                                  </div>
                                )}
                                <div className="flex items-center justify-between font-mono text-slate-500 dark:text-slate-400">
                                  <span>{ep.pdfUrl ? 'Documents :' : 'Structure :'}</span>
                                  <span>
                                    {ep.pdfUrl
                                      ? `Énoncé ${ep.totalPages} p.${ep.corrigeUrl ? ` • Corrigé ${ep.corrigePages ?? ''} p.` : ''}`
                                      : `${ep.questions.length} questions • Barème /20`}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Dual Mode Buttons: Visionnage Normal & Mode Concours */}
                            <div className="mt-5 space-y-2 border-t border-slate-200/80 pt-4 dark:border-white/10">
                              <div className="grid grid-cols-2 gap-2">
                                {/* Button 1: Normal Free Viewer */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenConcoursExam(ep, 'normal')}
                                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5 text-xs font-bold text-slate-800 shadow-xs transition hover:border-[#3978F6] hover:bg-slate-50 hover:text-[#3978F6] active:scale-[0.98] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
                                  title="Consulter le sujet en mode libre avec zoom, LaTeX et corrigé pas à pas"
                                >
                                  <Eye size={14} weight="bold" />
                                  <span>Visionnage Normal</span>
                                </button>

                                {/* Button 2: Strict Concours Simulation */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenConcoursExam(ep, 'concours')}
                                  className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3978F6] to-[#1e54c9] px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition hover:from-[#2e6ce8] hover:to-[#1746ad] hover:shadow-lg active:scale-[0.98]"
                                  title={`Lancer l’épreuve en conditions réelles (${ep.durationHours}h) avec chronomètre officiel, anti-triche et brouillon virtuel`}
                                >
                                  <Clock size={14} weight="bold" />
                                  <span>Mode Concours ({ep.durationHours}h)</span>
                                </button>
                              </div>

                              {ep.pdfUrl && (
                                <div className="grid grid-cols-2 gap-2">
                                  <a
                                    href={ep.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-400/20 dark:bg-indigo-500/10 dark:text-indigo-300"
                                  >
                                    <FilePdf size={14} weight="bold" />
                                    <span>Énoncé PDF</span>
                                  </a>
                                  {ep.corrigeUrl ? (
                                    <a
                                      href={ep.corrigeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300"
                                    >
                                      <FilePdf size={14} weight="bold" />
                                      <span>Corrigé PDF</span>
                                    </a>
                                  ) : (
                                    <span className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 px-3 py-2 text-xs font-bold text-slate-400 dark:border-white/10">
                                      Corrigé indisponible
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="flex items-center justify-center gap-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                                <div className="flex size-4 shrink-0 items-center justify-center rounded-full bg-white p-0.5 overflow-hidden shadow-2xs dark:bg-white/95">
                                  <img src={currentConcours.logoUrl} alt="" className="h-full w-full object-contain" />
                                </div>
                                <span>Épreuve officielle {currentConcours.shortName} • Session {selectedSessionYear}</span>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>

              {activeSessionEpreuves.length === 0 && (
                <div className="rounded-3xl border border-dashed border-slate-300 p-12 text-center dark:border-white/10">
                  <WarningCircle size={36} className="mx-auto text-slate-400 mb-3" />
                  <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">
                    Aucune épreuve trouvée pour ces filtres
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Essayez de réinitialiser vos filtres de matière ou de recherche.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEpreuveMatiere('all')
                      setExamSearchFilter('')
                    }}
                    className="mt-4 rounded-xl bg-[#3978F6] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#2866dc]"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              )}

              {/* Return to sessions list button */}
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSessionYear(null)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 px-5 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
                >
                  <ArrowLeft size={14} weight="bold" />
                  <span>Choisir une autre session ({currentConcours.shortName})</span>
                </button>
              </div>
            </div>
          )}
          </main>
        )
      })()}

      {/* ====================================================================== */}
      {/* PAGE 1 : SÉLECTION DU NIVEAU CPGE (SUP / SPÉ)                          */}
      {/* ====================================================================== */}
      {currentPage === 'niveaux' && (
        <main className="relative mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8 animate-in fade-in duration-300">
          {/* Top Bar Header */}
          <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200/80 pb-5 dark:border-white/10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-bold text-[#2866dc] dark:text-[#8db5ff]">
              <BookOpen size={15} weight="bold" />
              <span>COURS & TD CPGE</span>
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Portail des Programmes Académiques Préparatoires
            </span>
          </div>

          {/* Section Hero Headline */}
          <div className="mb-10 text-center sm:text-left">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#172033] dark:text-white">
              Sélectionnez votre Année CPGE
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Choisissez votre cycle d’études pour accéder directement aux matières, cours magistraux, fiches de synthèse et séances de travaux dirigés.
            </p>
          </div>

          {/* The 2 Prominent 3D Level Boxes: SUP vs SPÉ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 max-w-5xl mx-auto">
            {/* Box 1: NIVEAU SUP */}
            <div
              onClick={() => handleChooseLevelAndEnterMatieres('sup')}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-blue-500/30 bg-gradient-to-br from-white/95 via-blue-50/40 to-indigo-50/60 p-7 sm:p-9 shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:border-blue-500/70 dark:border-blue-500/20 dark:bg-gradient-to-br dark:from-[#111c33] dark:via-[#0c1629] dark:to-[#081020] cursor-pointer"
            >
              {/* Top Accent Gradient Line */}
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-600" />

              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3.5 py-1 font-mono text-xs font-bold text-blue-700 dark:text-blue-300 border border-blue-500/30">
                    <GraduationCap size={16} weight="bold" />
                    <span>1ÈRE ANNÉE CPGE</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                    Tronc Commun
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Niveau SUP
                </h2>
                <p className="mt-1 font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                  Filières MPSI • PCSI • PTSI • TSI 1
                </p>

                <p className="mt-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Acquisition des fondements mathématiques et scientifiques : analyse réelle, nombres complexes, dérivation & formules de Taylor, mécanique newtonienne, cinématique du solide et algorithmique fondamentale en Python.
                </p>

                {/* Matières Pills Preview */}
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-xl border border-blue-200/80 bg-blue-50/80 px-2.5 py-1 font-mono text-xs font-bold text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
                    Mathématiques (Algèbre & Analyse)
                  </span>
                  <span className="rounded-xl border border-sky-200/80 bg-sky-50/80 px-2.5 py-1 font-mono text-xs font-bold text-sky-800 dark:border-sky-500/20 dark:bg-sky-500/10 dark:text-sky-300">
                    Physique-Chimie (Mécanique & Optique)
                  </span>
                  <span className="rounded-xl border border-teal-200/80 bg-teal-50/80 px-2.5 py-1 font-mono text-xs font-bold text-teal-800 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-300">
                    Sciences Industrielles (Cinématique)
                  </span>
                  <span className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-2.5 py-1 font-mono text-xs font-bold text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                    Informatique (Algorithmique Python)
                  </span>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  4 matières • Cours & TD
                </span>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/25 transition-all group-hover:from-blue-500 group-hover:to-indigo-500 group-hover:shadow-lg group-hover:shadow-blue-500/35"
                >
                  <span>Entrer en SUP</span>
                  <ArrowRight size={14} weight="bold" className="transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* Box 2: NIVEAU SPÉ */}
            <div
              onClick={() => handleChooseLevelAndEnterMatieres('spe')}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-purple-500/30 bg-gradient-to-br from-white/95 via-purple-50/40 to-violet-50/60 p-7 sm:p-9 shadow-lg backdrop-blur-xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:border-purple-500/70 dark:border-purple-500/20 dark:bg-gradient-to-br dark:from-[#150d27] dark:via-[#0c1629] dark:to-[#081020] cursor-pointer"
            >
              {/* Top Accent Gradient Line */}
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-purple-500 via-pink-500 to-violet-600" />

              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-500/15 px-3.5 py-1 font-mono text-xs font-bold text-purple-700 dark:text-purple-300 border border-purple-500/30">
                    <Trophy size={16} weight="bold" />
                    <span>2ÈME ANNÉE CPGE</span>
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                    Année des Concours
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Niveau SPÉ
                </h2>
                <p className="mt-1 font-mono text-xs font-bold text-purple-600 dark:text-purple-400">
                  Filières MP • PSI • PC • TSI 2
                </p>

                <p className="mt-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Approfondissement théorique et préparation intensive aux concours d'ingénieurs : réduction des endomorphismes, séries entières & séries de Fourier, espaces préhilbertiens, électromagnétisme & Maxwell, systèmes asservis (SLCI) et algorithmique de graphes.
                </p>

                {/* Matières Pills Preview */}
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="rounded-xl border border-purple-200/80 bg-purple-50/80 px-2.5 py-1 font-mono text-xs font-bold text-purple-800 dark:border-purple-500/20 dark:bg-purple-500/10 dark:text-purple-300">
                    Mathématiques (Algèbre & Analyse II)
                  </span>
                  <span className="rounded-xl border border-blue-200/80 bg-blue-50/80 px-2.5 py-1 font-mono text-xs font-bold text-blue-800 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
                    Physique-Chimie (Électromagnétisme & Thermo)
                  </span>
                  <span className="rounded-xl border border-teal-200/80 bg-teal-50/80 px-2.5 py-1 font-mono text-xs font-bold text-teal-800 dark:border-teal-500/20 dark:bg-teal-500/10 dark:text-teal-300">
                    Sciences Industrielles (SLCI & Dynamique)
                  </span>
                  <span className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-2.5 py-1 font-mono text-xs font-bold text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                    Informatique (Graphes & Dynamique)
                  </span>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  4 matières • Cours & TD
                </span>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-purple-500/25 transition-all group-hover:from-purple-500 group-hover:to-violet-500 group-hover:shadow-lg group-hover:shadow-purple-500/35"
                >
                  <span>Entrer en SPÉ</span>
                  <ArrowRight size={14} weight="bold" className="transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ====================================================================== */}
      {/* PAGE 1.5 : MATIÈRES DE COURS DU NIVEAU SÉLECTIONNÉ (SUP / SPÉ)         */}
      {/* ====================================================================== */}
      {currentPage === 'matieres' && (
        <main className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
          {/* Top Bar Header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateToSectionPage('niveaux')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Changer de Niveau (SUP / SPÉ)</span>
              </button>

              <nav className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                <button
                  type="button"
                  onClick={() => navigateToSectionPage('niveaux')}
                  className="hover:text-[#3978F6]"
                >
                  Programme CPGE
                </button>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">
                  Niveau {selectedLevel === 'sup' ? 'SUP (1ère Année)' : 'SPÉ (2ème Année)'}
                </span>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#172033] dark:text-white">Matières</span>
              </nav>
            </div>

            {/* Quick Segmented Toggle Between SUP and SPÉ */}
            <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-100 p-1 text-xs dark:border-white/10 dark:bg-[#101f3c]">
              <button
                type="button"
                onClick={() => handleSelectLevel('sup')}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold transition ${
                  selectedLevel === 'sup'
                    ? 'bg-white text-blue-600 shadow-xs dark:bg-[#1a2f55] dark:text-blue-300'
                    : 'text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <GraduationCap size={14} weight="bold" />
                <span>Niveau SUP</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectLevel('spe')}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold transition ${
                  selectedLevel === 'spe'
                    ? 'bg-white text-purple-600 shadow-xs dark:bg-[#2e1065] dark:text-purple-300'
                    : 'text-slate-600 hover:text-black dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Trophy size={14} weight="bold" />
                <span>Niveau SPÉ</span>
              </button>
            </div>
          </div>

          <div className="mb-8 text-center sm:text-left">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-[#eaf2ff]">
              Matières du Programme — Niveau {selectedLevel === 'sup' ? 'SUP (1ère Année)' : 'SPÉ (2ème Année)'}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#71809A] dark:text-[#91a9c8] max-w-2xl">
              Programme marocain {selectedLevel === 'sup' ? 'MPSI' : 'MP'}. Sélectionnez une matière pour voir les chapitres et les cours et TD disponibles.
            </p>
          </div>

          {/* Responsive 4-Column Grid of tactile Glassmorphic Folder Cards (configured for level) */}
          <GlassmorphicFolderCards
            level={selectedLevel}
            onSelectSubject={handleOpenSubjectCourses}
            subjects={getSubjectFoldersForLevel(selectedLevel).map(subject => {
              const count = publishedCourses.filter(course => course.subjectId === subject.id && course.level === selectedLevel).length
              return {
                ...subject,
                chaptersCountText: count > 0 ? `${count} chapitre${count > 1 ? 's' : ''} avec cours et TD` : 'Chapitres du programme',
              }
            })}
          />
        </main>
      )}

      {/* ====================================================================== */}
      {/* PAGE 2 : LISTE DES CHAPITRES DE COURS PAR MATIÈRE                      */}
      {/* ====================================================================== */}
      {currentPage === 'courses' && selectedPdfDocument && (
        <DeferredCoursePdfReader key={selectedPdfDocument.sourceUrl} document={selectedPdfDocument}
          tools={<StudyWorkDeposit kind={selectedPdfDocument.type === 'TD' ? 'td' : 'cours'}
            resourceId={selectedPdfDocument.sourceUrl} title={selectedPdfDocument.title} />} studyDocument={{
          section: 'cours', documentId: selectedPdfDocument.sourceUrl, part: selectedPdfDocument.type === 'TD' ? 'td' : 'course',
          title: selectedPdfDocument.title, subjectCode: selectedPdfDocument.subject as StudySubject,
        }} onBack={closePdfDocument} onReport={onReport && (() => onReport({
          ref: selectedPdfDocument.sourceUrl,
          title: selectedPdfDocument.title,
        }))} />
      )}
      {currentPage === 'courses' && !selectedPdfDocument && (
        <main className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
          {/* Header & Back Button to Matières */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-5 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigateToSectionPage('matieres')}
                className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Retour aux Matières ({selectedLevel.toUpperCase()})</span>
              </button>

              <nav className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                <button type="button" onClick={() => navigateToSectionPage('matieres')} className="hover:text-[#3978F6]">
                  Niveau {selectedLevel === 'sup' ? 'SUP' : 'SPÉ'}
                </button>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#172033] dark:text-white">{currentSubject.name}</span>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">Chapitres de Cours</span>
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#3978F6]/15 px-3 py-1 text-xs font-bold text-[#2866dc] dark:bg-[#3978F6]/30 dark:text-[#9cc0ff]">
                {pdfChapters.length} chapitres
              </span>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] dark:text-[#eaf2ff]">
              Chapitres de {currentSubject.name} — Niveau {selectedLevel === 'sup' ? 'SUP (1ère Année)' : 'SPÉ (2ème Année)'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#71809A] dark:text-[#91a9c8]">
              Sélectionnez un chapitre pour ouvrir sa Partie Cours (théorie, théorèmes et fiches) ou sa Partie TD (exercices d’application).
            </p>
          </div>

          {/* GRID OF COURSES CHAPTERS */}
          {publishedStatus === 'loading' && <p role="status" className="mb-4 text-sm text-slate-500">Chargement des cours publiés…</p>}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-2">
            {pdfChapters.map(chapter => {
              const c = publishedByTitle.get(chapter.course.title)
              const openExistingPdf = openPdfDocument
              if (!c) return <PdfCourseChapterCard key={chapter.id} chapter={chapter} onOpen={openExistingPdf} />
              const hasCourse = hasChapterPart(c, 'COURSE')
              const hasTd = hasChapterPart(c, 'TD')
              return (
              <div
                key={c.id}
                className="glowing-card rounded-3xl p-6 shadow-xl border border-slate-200/90 dark:border-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#3978F6]/15 px-2.5 py-1 text-xs font-bold text-[#2866dc] dark:bg-[#3978F6]/30 dark:text-[#9cc0ff]">
                      Chapitre {c.chapterNumber} • {c.stream}
                    </span>
                    {c.difficultyStars > 0 && <div className="flex items-center gap-0.5">
                      {Array.from({ length: 4 }).map((_, s) => (
                        <Star
                          key={s}
                          size={14}
                          weight={s < c.difficultyStars ? 'fill' : 'regular'}
                          className={s < c.difficultyStars ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}
                        />
                      ))}
                    </div>}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-[#172033] dark:text-white leading-snug">
                    {c.title}
                  </h2>
                  {c.subTitle && <p className="mt-1 text-xs text-[#71809A] dark:text-[#91a9c8]">
                    {c.subTitle}
                  </p>}

                  {c.summary && <p className="mt-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {c.summary}
                  </p>}

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    {c.durationEstimate && <span className="flex items-center gap-1 font-semibold">
                      <Clock size={14} weight="bold" />
                      <span>{c.durationEstimate}</span>
                    </span>}
                    {c.exercises.length > 0 && <span className="flex items-center gap-1 font-semibold">
                      <CheckSquare size={14} weight="bold" />
                      <span>{c.exercises.length} exercices corrigés</span>
                    </span>}
                    {!!c.chapterMaterials?.length && <span>{c.chapterMaterials.length} {c.chapterMaterials.length === 1 ? 'contenu ajouté' : 'contenus ajoutés'}</span>}
                  </div>
                </div>

                {/* 2 Clear Action Buttons: Ouvrir Cours vs Ouvrir TD */}
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200/80 pt-4 dark:border-white/10">
                  <button
                    type="button"
                    disabled={!hasCourse && !chapter.course.localPdfUrl}
                    onClick={() => hasCourse ? handleOpenCoursePart(c.id, 'cours') : openExistingPdf(chapter.course)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-4 py-3 text-xs font-semibold text-slate-800 transition hover:border-[#2563eb] hover:text-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-blue-400/50 dark:hover:text-blue-300"
                  >
                    <CourseIcon size={17} strokeWidth={1.65} className="shrink-0" />
                    <span>{hasCourse || chapter.course.localPdfUrl ? 'Ouvrir Partie Cours' : 'Cours · À ajouter'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasTd && !chapter.td?.localPdfUrl}
                    onClick={() => hasTd ? handleOpenCoursePart(c.id, 'td') : chapter.td && openExistingPdf(chapter.td)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#1e3a8a] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#1d4ed8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2563eb] dark:hover:bg-[#3b82f6]"
                  >
                    <TdIcon size={17} strokeWidth={1.65} className="shrink-0" />
                    <span>{hasTd || chapter.td?.localPdfUrl ? 'Ouvrir Partie TD' : 'TD · À ajouter'}</span>
                  </button>
                </div>
              </div>
              )
            })}
          </div>
        </main>
      )}

      {/* ====================================================================== */}
      {/* PAGE 3 : PARTIE COURS (DEDICATED FULL-PAGE COURSE THEORY & PDF)         */}
      {/* ====================================================================== */}
      {selectedChapterPdf && (currentPage === 'cours' || currentPage === 'td') && (
        <DeferredCoursePdfReader
          key={selectedChapterPdf.id}
          document={chapterMaterialPdf(selectedChapterPdf)}
          tools={<StudyWorkDeposit kind={selectedChapterPdf.type === 'TD' ? 'td' : 'cours'}
            resourceId={'supplement/' + selectedChapterPdf.id} title={selectedChapterPdf.title} />}
          onBack={closeChapterPdf}
          backLabel="Retour au chapitre"
          studyDocument={{
            section: 'cours', part: selectedChapterPdf.type === 'TD' ? 'td' : 'course',
            documentId: 'supplement/' + selectedChapterPdf.id, title: selectedChapterPdf.title,
            subjectCode: selectedChapterPdf.subject,
          }}
        />
      )}
      {currentPage === 'cours' && !selectedChapterPdf && (
        <main className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
          {/* Top Navigation Bar of the Course Page */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateToSectionPage('courses')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Retour aux Chapitres ({currentSubject.name})</span>
              </button>

              <nav className="flex items-center gap-1.5 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                <button type="button" onClick={() => navigateToSectionPage('matieres')} className="hover:text-[#3978F6]">
                  Niveau {selectedLevel === 'sup' ? 'SUP' : 'SPÉ'}
                </button>
                <CaretRight size={12} weight="bold" />
                <button type="button" onClick={() => navigateToSectionPage('courses')} className="hover:text-[#3978F6]">
                  {currentSubject.name}
                </button>
                <CaretRight size={12} weight="bold" />
                <button type="button" onClick={() => navigateToSectionPage('courses')} className="hover:text-[#3978F6]">
                  Chapitre {currentCourse.chapterNumber}
                </button>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">Partie Cours</span>
              </nav>
            </div>

            {/* Switch to TD Button */}
            {hasChapterPart(currentCourse, 'TD') && <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenCoursePart(currentCourse.id, 'td')}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3978F6] to-[#2563eb] px-4 py-2 text-xs font-bold text-white shadow-md transition hover:brightness-110"
              >
                <span>Aller à la Partie TD</span>
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>}
          </div>

          {/* Course Title Header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="rounded-md border border-[#3978F6]/30 bg-[#3978F6]/10 px-2.5 py-0.5 text-xs font-bold text-[#2866dc] dark:text-[#8db5ff]">
                {currentCourse.stream} • Chapitre {currentCourse.chapterNumber}
              </span>
              <h1 className="mt-1 text-xl sm:text-3xl font-bold text-[#172033] dark:text-white">
                {currentCourse.title}
              </h1>
            </div>

            <StudyWorkDeposit key={currentCourse.id} kind="cours" resourceId={'chapter/' + currentCourse.id} title={currentCourse.title} />
            {/* Sub-mode switcher inside Cours: Fiche Interactive vs Planche PDF */}
            {(!currentCourse.published || currentCourse.published.pdfUrl) && <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-100 p-1 text-xs dark:border-white/10 dark:bg-[#101f3c]">
              <button
                type="button"
                onClick={() => setActiveCourseMode('interactive')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition ${
                  activeCourseMode === 'interactive'
                    ? 'bg-white text-[#3978F6] shadow-sm dark:bg-[#1e3256] dark:text-white'
                    : 'text-slate-600 hover:text-black dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Lightning size={14} weight="fill" className="text-amber-400" />
                <span>Fiche Interactive KaTeX</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCourseMode('pdf')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-bold transition ${
                  activeCourseMode === 'pdf'
                    ? 'bg-white text-[#3978F6] shadow-sm dark:bg-[#1e3256] dark:text-white'
                    : 'text-slate-600 hover:text-black dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <FilePdf size={14} weight="bold" />
                <span>{currentCourse.published ? 'Support PDF' : 'Planche PDF Officielle'}</span>
              </button>
            </div>}
          </div>

          {/* Interactive Course Mode */}
          {activeCourseMode === 'interactive' && (
            <div className="space-y-6">
              {/* Objectives */}
              {currentCourse.summary && <div className="glowing-card rounded-2xl p-5 shadow-lg border border-[#3978F6]/25">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-xl bg-[#3978F6]/15 text-[#3978F6]">
                    <GraduationCap size={18} weight="fill" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#172033] dark:text-white">
                      Objectifs & Compétences Clés CNC
                    </h2>
                    <p className="text-xs text-[#71809A] dark:text-[#91a9c8]">
                      Exigible aux épreuves écrites et orales du Concours National Commun
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
                  {currentCourse.summary}
                </p>
                {currentCourse.published?.source && <PublishedSourceCredit source={currentCourse.published.source} />}
              </div>}

              {/* Course Theory Sections */}
              {currentCourse.theorySections.map((sec, secIdx) => (
                <article key={secIdx} className="glowing-card rounded-2xl p-6 shadow-lg space-y-4">
                  <h2 className="border-l-4 border-[#3978F6] pl-3 text-sm sm:text-base font-bold text-[#172033] dark:text-white">
                    {sec.title}
                  </h2>
                  {currentCourse.published ? (
                    <CourseLatex value={sec.content} className="text-sm leading-relaxed text-slate-700 dark:text-slate-300" />
                  ) : (
                    <p className="text-xs sm:text-[13px] leading-relaxed text-justify text-slate-700 dark:text-slate-300">{sec.content}</p>
                  )}

                  {sec.mathFormula && (
                    <div className="my-3 rounded-xl border border-slate-200/90 bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
                      <MathFormula math={sec.mathFormula} block />
                    </div>
                  )}

                  {/* Theorems */}
                  {sec.theorems && sec.theorems.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {sec.theorems.map((th, thIdx) => (
                        <div
                          key={thIdx}
                          className="rounded-xl border border-blue-400/30 bg-blue-500/5 p-4 dark:border-blue-500/20 dark:bg-blue-500/5"
                        >
                          <p className="font-bold text-xs sm:text-[13px] text-blue-900 dark:text-blue-300">
                            {th.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                            {th.content}
                          </p>
                          {th.math && (
                            <div className="my-2">
                              <MathFormula math={th.math} block />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Trap Warning */}
                  {sec.trap && (
                    <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
                      <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-bold text-xs">
                        <WarningCircle size={17} weight="fill" className="text-amber-500" />
                        <span>{sec.trap.title}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                        {sec.trap.content}
                      </p>
                      {sec.trap.math && (
                        <div className="my-2">
                          <MathFormula math={sec.trap.math} block />
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}

              <ChapterMaterials entries={currentCourse.chapterMaterials} type="COURSE" onOpenPdf={openChapterPdf} />

              {/* Bottom Call to Action: Go to TD Page */}
              {currentCourse.exercises.length > 0 && <div className="rounded-2xl bg-gradient-to-r from-[#101b33] via-[#16274a] to-[#101b33] p-6 text-white shadow-xl border border-[#3978F6]/30 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold">
                    Prêt pour les Travaux Dirigés&nbsp;?
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    {currentCourse.published
                      ? `Entraînez-vous avec ${currentCourse.exercises.length} exercices corrigés.`
                      : `Ouvrez la page dédiée aux TD pour vous entraîner sur les ${currentCourse.exercises.length} exercices d’annales CNC avec les pochettes 3D.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenCoursePart(currentCourse.id, 'td')}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3978F6] to-[#2563eb] px-5 py-3 text-xs font-bold text-white shadow-lg transition hover:brightness-110 active:scale-95"
                >
                  <Lightning size={16} weight="fill" className="text-amber-300" />
                  <span>Ouvrir la Page des TD</span>
                  <ArrowRight size={14} weight="bold" />
                </button>
              </div>}
            </div>
          )}

          {/* PDF Mode (Planche de Cours) */}
          {activeCourseMode === 'pdf' && currentCourse.published?.pdfUrl && (
            <DeferredCoursePdfReader
              key={currentCourse.id}
              document={publishedPdf(currentCourse, currentCourse.title, currentCourse.published.pdfUrl, 'COURSE')}
              onBack={() => setActiveCourseMode('interactive')}
              backLabel="Retour au cours interactif"
              studyDocument={{ section: 'cours', part: 'course', documentId: currentCourse.id, title: currentCourse.title, subjectCode: studySubjects[currentCourse.subjectId] }}
            />
          )}
          {activeCourseMode === 'pdf' && !currentCourse.published && (
            <div className="space-y-4">
              <div className="glass-container flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 shadow-md">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-[#172033] dark:text-white">Planche PDF de Cours :</span>
                  <span className="rounded bg-slate-200/60 px-2 py-0.5 font-mono text-xs font-semibold dark:bg-white/10">
                    {currentCourse.pdfInfo.fileName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPdfZoom((z) => Math.max(60, z - 10))}
                    className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5"
                    title="Zoom arrière"
                  >
                    <MagnifyingGlassMinus size={15} weight="bold" />
                  </button>
                  <span className="font-mono text-xs font-bold text-[#172033] dark:text-white min-w-12 text-center">
                    {pdfZoom}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setPdfZoom((z) => Math.min(180, z + 10))}
                    className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5"
                    title="Zoom avant"
                  >
                    <MagnifyingGlassPlus size={15} weight="bold" />
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5"
                    title="Imprimer la planche"
                  >
                    <Printer size={15} weight="bold" />
                  </button>
                </div>
              </div>

              {/* Rendered Course Sheet */}
              <div
                className={`mx-auto max-w-4xl rounded-2xl border border-slate-300/80 bg-white p-8 text-black shadow-2xl dark:bg-[#0c1628] dark:text-[#f1f5f9] dark:border-white/15 ${
                  isPdfFullscreen ? 'fixed inset-4 z-50 overflow-y-auto max-w-none' : ''
                }`}
                style={{ transform: `scale(${pdfZoom / 100})`, transformOrigin: 'top center' }}
              >
                <div className="border-b-2 border-black pb-4 text-center dark:border-white/30">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">
                    Royaume du Maroc — Ministère de l’Enseignement Supérieur
                  </p>
                  <h2 className="mt-1 text-base font-bold tracking-tight sm:text-lg">
                    {currentCourse.pdfInfo.officialTitle}
                  </h2>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {currentCourse.pdfInfo.epreuve} • {currentCourse.pdfInfo.session} • Durée : {currentCourse.pdfInfo.duration}
                  </p>
                </div>

                <div className="mt-6 space-y-6 text-xs sm:text-[13px] leading-relaxed">
                  {currentCourse.theorySections.map((sec, idx) => (
                    <div key={idx}>
                      <h3 className="border-l-4 border-[#3978F6] pl-3 text-sm font-bold text-[#172033] dark:text-white">
                        {sec.title}
                      </h3>
                      <p className="mt-2 text-justify">{sec.content}</p>
                      {sec.mathFormula && <MathFormula math={sec.mathFormula} block />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ====================================================================== */}
      {/* PAGE 4 : PARTIE TD (DEDICATED FULL-PAGE TD WITH 3D GLASS FOLDERS)      */}
      {/* ====================================================================== */}
      {currentPage === 'td' && !selectedChapterPdf && exercisePdf && exercisePdfUrl && exercisePdfTitle && (
        <DeferredCoursePdfReader
          key={exercisePdfUrl}
          document={publishedPdf(currentCourse, exercisePdfTitle, exercisePdfUrl, 'TD')}
          tools={<StudyWorkDeposit key={exercisePdf.exercise.id} kind="td" resourceId={'exercise/' + currentCourse.id + '/' + exercisePdf.exercise.id}
            title={exercisePdf.exercise.title} correction={exerciseCorrection([exercisePdf.exercise])} />}
          onBack={closeExercisePdf}
          backLabel="Retour à l’exercice"
          studyDocument={{
            section: 'cours', part: 'td',
            documentId: exercisePdf.exercise.id + '/' + exercisePdf.part, title: exercisePdfTitle, subjectCode: studySubjects[currentCourse.subjectId],
          }}
        />
      )}
      {currentPage === 'td' && !selectedChapterPdf && (!exercisePdf || !exercisePdfUrl) && (
        <main className="relative mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:px-8 animate-in fade-in duration-300">
          {/* Top Navigation Bar of the TD Page */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigateToSectionPage('courses')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm transition hover:border-[#3978F6] hover:text-[#3978F6] dark:border-white/10 dark:bg-[#122240] dark:text-slate-200"
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Retour aux Chapitres ({currentSubject.name})</span>
              </button>

              <nav className="flex items-center gap-1.5 text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
                <button type="button" onClick={() => navigateToSectionPage('matieres')} className="hover:text-[#3978F6]">
                  Niveau {selectedLevel === 'sup' ? 'SUP' : 'SPÉ'}
                </button>
                <CaretRight size={12} weight="bold" />
                <button type="button" onClick={() => navigateToSectionPage('courses')} className="hover:text-[#3978F6]">
                  {currentSubject.name}
                </button>
                <CaretRight size={12} weight="bold" />
                <button type="button" onClick={() => navigateToSectionPage('courses')} className="hover:text-[#3978F6]">
                  Chapitre {currentCourse.chapterNumber}
                </button>
                <CaretRight size={12} weight="bold" />
                <span className="font-bold text-[#3978F6] dark:text-[#74a5ff]">
                  Partie TD (Exercices)
                </span>
              </nav>
            </div>

            {/* Switch to Cours Button */}
            <div className="flex flex-wrap items-center gap-2">
              <StudyWorkDeposit key={currentCourse.id} kind="td" resourceId={'chapter/' + currentCourse.id}
                title={'TD — ' + currentCourse.title.replace(/^Chapitre \d+ - /, '')} correction={exerciseCorrection(currentCourse.exercises)} />
              <button type="button" disabled className="ui-button-secondary cursor-not-allowed opacity-50">QCM (à venir)</button>
              {hasChapterPart(currentCourse, 'COURSE') && (
                <button
                  type="button"
                  onClick={() => handleOpenCoursePart(currentCourse.id, 'cours')}
                  className="flex items-center gap-2 rounded-xl border border-[#3978F6]/40 bg-[#3978F6]/10 px-4 py-2 text-xs font-bold text-[#2866dc] transition hover:bg-[#3978F6] hover:text-white dark:text-[#8db5ff]"
                >
                  <BookOpen size={14} weight="bold" />
                  <span>Consulter la Partie Cours</span>
                </button>
              )}
            </div>
          </div>

          {/* TD Header Title */}
          <div className="mb-6">
            <span className="rounded-md border border-[#3978F6]/30 bg-[#3978F6]/10 px-2.5 py-0.5 text-xs font-bold text-[#2866dc] dark:text-[#8db5ff]">
              {currentCourse.published ? 'Travaux dirigés' : 'Travaux Dirigés Officiels'} • {currentCourse.stream}
            </span>
            <h1 className="mt-1 text-xl sm:text-3xl font-bold text-[#172033] dark:text-white">
              TD — {currentCourse.title.replace(/^Chapitre \d+ — /, '')}
            </h1>
            {currentCourse.exercises.length > 0 && <p className="mt-1 text-xs sm:text-sm text-[#71809A] dark:text-[#91a9c8]">
              {currentCourse.published
                ? `${currentCourse.exercises.length} exercices avec indications progressives, corrigés détaillés et auto-évaluation.`
                : 'Planches d’exercices d’annales CNC avec indications méthodologiques, corrigés pas à pas et évaluation adaptative.'}
            </p>}
          </div>

          {currentCourse.published?.source && <div className="mb-5">
            <PublishedSourceCredit source={currentCourse.published.source}>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {currentCourse.exercises.map(exercise => exercise.published?.sourceUrl && (
                  <li key={exercise.id}>{exercise.title} · <a className="underline" href={exercise.published.sourceUrl} target="_blank" rel="noopener noreferrer">{exercise.source}</a></li>
                ))}
              </ul>
            </PublishedSourceCredit>
          </div>}
          {currentCourse.chapterMaterials?.some(item => item.type === 'TD') && <div className="mb-6">
            <ChapterMaterials entries={currentCourse.chapterMaterials} type="TD" onOpenPdf={openChapterPdf} />
          </div>}
          {/* Exercices du TD */}
          {currentCourse.exercises.length > 0 && <div className="space-y-6">
            {/* Exercises List */}
            <div className="space-y-6">
              {currentCourse.exercises.map(exercise => (
                <ExercisePracticeCard
                  key={exercise.id}
                  exercise={exercise}
                  hintCount={unlockedHints[exercise.id] || 0}
                  isSolOpen={revealedSolutions[exercise.id] || false}
                  currentEval={exerciseEvaluations[exercise.id] ?? exercise.evalStatus}
                  isSaving={Boolean(savingRating)}
                  ratingError={ratingError?.exercise === exercise.id ? ratingError.message : undefined}
                  onReport={() => onReport ? onReport({ ref: exercise.id, title: exercise.title }) : onNavigateToContact()}
                  onOpenPdf={part => openExercisePdf(exercise, part)}
                  onHint={() => toggleHint(exercise.id, exercise.hints.length)}
                  onToggleSolution={() => toggleSolution(exercise.id)}
                  onRate={rating => handleEvaluation(exercise, rating)}
                />
              ))}
            </div>

          </div>}
        </main>
      )}

      {/* ====================================================================== */}
      {/* PAGE 5 : ÉPREUVE CONCOURS BLANC TYPE CPGE (DOUBLE MODE PDF)            */}
      {/* ====================================================================== */}
      {currentPage === 'exam' && (
        <main className="relative mx-auto max-w-[1700px] px-2 py-4 sm:px-4 lg:px-6 animate-in fade-in duration-300">
          <ConcoursPdfExamViewer
            exam={selectedConcoursExamItem ?? currentExam}
            initialMode={examInitialMode}
            initialDocument={examInitialPart}
            onReport={onReport && (() => {
              const exam = selectedConcoursExamItem ?? currentExam
              onReport({ ref: exam.id, title: exam.title })
            })}
            onBack={() => navigateToSectionPage('concours_detail')}
          />
        </main>
      )}

      {/* Footer */}
      {!hideNavbar && (
        <Footer
          onNavigateToContactAdmin={onNavigateToContact}
          onNavigateToExoPdf={() => {}}
        />
      )}
    </div>
  )
}
