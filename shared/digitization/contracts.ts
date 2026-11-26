export const documentKinds = ['COURSE', 'TD_SUBMISSION', 'CONCOURS', 'PROBLEM', 'OTHER'] as const
export const blockKinds = [
  'TITLE', 'SECTION', 'DEFINITION', 'THEOREM', 'PROOF', 'PROBLEM', 'PART',
  'QUESTION', 'SUBQUESTION', 'TEXT', 'EQUATION', 'TABLE', 'FIGURE',
] as const
export const exportFormats = ['PDF', 'LATEX', 'HTML'] as const
export const workspaceSubjects = ['MATH', 'PHYS', 'CHEM', 'SI', 'INFO', 'LANG'] as const
export const maxUploadBytes = 24 * 1024 * 1024
export const maxFileBytes = 16 * 1024 * 1024
export const maxPhotos = 12
export const maxPages = 24

export type DocumentKind = typeof documentKinds[number]
export type BlockKind = typeof blockKinds[number]
export type ExportFormat = typeof exportFormats[number]
export type Bounds = { x: number; y: number; w: number; h: number }
export type DigitalBlock = {
  id: string
  page: number
  kind: BlockKind
  text: string
  bounds?: Bounds
  confidence?: number
  alternatives?: string[]
  layout?: { section: number; column?: 1 | 2; line: number; inline?: boolean; separator?: boolean }
}

export function needsRecognitionReview(block: Pick<DigitalBlock, 'confidence'>) {
  return block.confidence !== undefined && block.confidence < .8
}

export type AcademicContext = {
  subject?: typeof workspaceSubjects[number]
  level?: 'SUP' | 'SPE'
  courseRef?: string
  tdRef?: string
  concoursRef?: string
  problemRef?: string
}

export const kindLabels: Record<DocumentKind, string> = {
  COURSE: 'Cours', TD_SUBMISSION: 'Ma réponse au TD', CONCOURS: 'Concours', PROBLEM: 'Exercice ou problème', OTHER: 'Autre',
}
export const subjectLabels: Record<NonNullable<AcademicContext['subject']>, string> = {
  MATH: 'Mathématiques', PHYS: 'Physique', CHEM: 'Chimie', SI: 'Sciences industrielles', INFO: 'Informatique', LANG: 'Langues',
}

export function folderSuggestion(kind: DocumentKind, title: string, subject?: AcademicContext['subject']) {
  return [subject && subjectLabels[subject], title.trim(), kindLabels[kind]].filter(Boolean).join(' — ').slice(0, 120)
}
