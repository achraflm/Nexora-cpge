'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CourseExercise, CourseItem } from '@/lib/course-types'
import { getPublishedCourses, saveExerciseRating } from '@/lib/published-courses'
import { COURSES_DATABASE } from './study-catalog'

export function usePublishedCourseCatalog(section?: 'cours' | 'annales' | 'concours' | 'matieres') {
  const [publishedCourses, setPublishedCourses] = useState<CourseItem[]>([])
  const [publishedStatus, setPublishedStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reloadPublished, setReloadPublished] = useState(0)
  useEffect(() => {
    if (section === 'annales') return
    const controller = new AbortController()
    setPublishedStatus('loading')
    getPublishedCourses(controller.signal)
      .then(courses => {
        if (controller.signal.aborted) return
        setPublishedCourses(courses)
        setPublishedStatus('ready')
      })
      .catch(() => { if (!controller.signal.aborted) setPublishedStatus('error') })
    return () => controller.abort()
  }, [section, reloadPublished])
  const catalogCourses = useMemo(() => {
    const replaced = new Set(publishedCourses.map(course => course.published?.legacyId))
    return [...publishedCourses, ...COURSES_DATABASE.filter(course => !replaced.has(course.id))]
  }, [publishedCourses])
  return { publishedCourses, publishedStatus, catalogCourses, reload: () => setReloadPublished(value => value + 1) }
}

export function useExercisePractice() {
  const [pdfUsed, setPdfUsed] = useState<Record<string, boolean>>({})
  const [savingRating, setSavingRating] = useState<string | null>(null)
  const pendingRatings = useRef(new Map<string, string>())
  const [ratingError, setRatingError] = useState<{ exercise: string; message: string } | null>(null)
  const [unlockedHints, setUnlockedHints] = useState<Record<string, number>>({})
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({})
  const [exerciseEvaluations, setExerciseEvaluations] = useState<Record<string, 'mastered' | 'with_help' | 'review'>>({
    'exo-math-1': 'mastered',
  })

  const toggleHint = (exoId: string, totalHints: number) => {
    setUnlockedHints((prev) => {
      const current = prev[exoId] || 0
      const next = current < totalHints ? current + 1 : current
      return { ...prev, [exoId]: next }
    })
  }

  const toggleSolution = (exoId: string) => {
    setRevealedSolutions((prev) => ({
      ...prev,
      [exoId]: !prev[exoId],
    }))
  }

  const handleEvaluation = async (exercise: CourseExercise, rating: 'mastered' | 'with_help' | 'review') => {
    const exoId = exercise.id
    if (exercise.published) {
      if (savingRating) return
      const hintUsed = (unlockedHints[exoId] ?? 0) > 0
      const usedPdf = Boolean(pdfUsed[exoId])
      const key = `${exoId}:${rating}:${hintUsed}:${usedPdf}`
      const requestId = pendingRatings.current.get(key) ?? crypto.randomUUID()
      pendingRatings.current.set(key, requestId)
      setSavingRating(exoId)
      setRatingError(null)
      try {
        await saveExerciseRating(exoId, requestId, rating, hintUsed, usedPdf)
        pendingRatings.current.delete(key)
      } catch (error) {
        setRatingError({ exercise: exoId, message: (error as Error).message })
        return
      } finally {
        setSavingRating(null)
      }
    }
    setExerciseEvaluations((prev) => ({
      ...prev,
      [exoId]: rating,
    }))
  }

  function markPdfUsed(exerciseId: string) {
    setPdfUsed(value => ({ ...value, [exerciseId]: true }))
  }

  return {
    unlockedHints, revealedSolutions, exerciseEvaluations, savingRating, ratingError,
    toggleHint, toggleSolution, handleEvaluation, markPdfUsed,
  }
}
