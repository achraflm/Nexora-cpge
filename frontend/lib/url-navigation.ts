'use client'

export const STUDY_SUB_KEYS = [
  'view',
  'level',
  'subject',
  'course',
  'pdf',
  'mat',
  'ex',
  'exPart',
  'concours',
  'year',
  'exam',
  'part',
  'mode',
  'problem',
  'resource',
] as const

export function readSearchParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams()
  return new URLSearchParams(window.location.search)
}

export function updateUrlParams(
  updates: Record<string, string | null | undefined>,
  options?: { replace?: boolean; clearKeys?: readonly string[] },
) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (options?.clearKeys) {
    for (const key of options.clearKeys) url.searchParams.delete(key)
  }
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === '') url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  }
  if (url.href === window.location.href) return
  if (options?.replace) window.history.replaceState(null, '', url)
  else window.history.pushState(null, '', url)
}
