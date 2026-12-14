import type { ConcoursId } from '@/components/ui/glassmorphic-folder-cards'
import type { ChapterMaterial } from './chapter-materials'

export interface PublishedSource {
  book: string
  author: string
  url: string
  license: string
  licenseUrl: string
  attributionUrl?: string
}

export interface CourseExercise {
  id: string
  refCode: string
  source: string
  difficultyStars: number
  title: string
  statement: string
  statementMath?: string[]
  hints: string[]
  solutionSteps: {
    stepTitle: string
    content: string
    math?: string
  }[]
  evalStatus?: 'mastered' | 'with_help' | 'review'
  published?: { sourceUrl: string | null; statementPdfUrl: string | null; correctionPdfUrl: string | null }
}

export interface CourseSection {
  title: string
  content: string
  mathFormula?: string
  theorems?: {
    title: string
    content: string
    math?: string
  }[]
  trap?: {
    title: string
    content: string
    math?: string
  }
}

export interface CourseItem {
  id: string
  level?: 'sup' | 'spe'
  concoursId?: ConcoursId
  subjectId: 'maths' | 'physique' | 'si' | 'info'
  chapterNumber: number
  title: string
  subTitle: string
  stream: string
  durationEstimate: string
  difficultyStars: number
  summary: string
  pdfInfo: {
    fileName: string
    officialTitle: string
    epreuve: string
    session: string
    duration: string
    totalPages: number
  }
  theorySections: CourseSection[]
  exercises: CourseExercise[]
  published?: { source: PublishedSource | null; pdfUrl: string | null; legacyId: string | null }
  chapterMaterials?: ChapterMaterial[]
}
