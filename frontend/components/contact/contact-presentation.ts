export const categories = {
  ERRATUM: 'Erratum', PEDAGOGICAL_QUESTION: 'Question pédagogique',
  TECHNICAL_ISSUE: 'Problème technique', BOOK_SUGGESTION: 'Suggestion d’ouvrage',
}
export const statuses = { OPEN: 'Ouvert', IN_PROGRESS: 'En cours', RESOLVED: 'Résolu' }

export const field = 'min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950/60'
export const date = (value: string) => new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
export const publishedDocument = /^RES-([a-f0-9-]{36})$/i
