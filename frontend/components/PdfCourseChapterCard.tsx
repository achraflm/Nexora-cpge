'use client'

import { AnnalesIcon, CourseIcon, TdIcon } from '@/components/ui/nexora-icons'
import type { CourseDocument, PdfCourseChapter } from '@/lib/pdf-course-chapters'

export function PdfCourseChapterCard({ chapter, onOpen }: {
  chapter: PdfCourseChapter
  onOpen: (document: CourseDocument) => void
}) {
  const { course, td } = chapter
  return (
    <article className="glowing-card flex flex-col justify-between rounded-3xl border border-slate-200/90 p-6 shadow-xl dark:border-white/10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md bg-blue-500/12 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300">Chapitre {course.orderIndex} · {course.level === 'SUP' ? 'Sup MPSI' : 'Spé MP'}</span>
          <span className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-[#1e3a8a] dark:border-white/10 dark:bg-white/[0.04] dark:text-[#93b8ff]">
            <AnnalesIcon size={16} strokeWidth={1.65} />
          </span>
        </div>
        <h2 className="mt-3 text-lg font-bold leading-snug text-slate-900 dark:text-white">{course.title}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{course.localPdfUrl ? 'Cours PDF · Lecture intégrée dans Nexora' : 'Contenu pédagogique à venir.'}</p>
        {td && !chapter.planned && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">TD associé : {td.title.replace('Exercices — ', '').replace('Exercices et problèmes — ', '')}</p>}
      </div>
      <div className="mt-6 grid gap-3 border-t border-slate-200/80 pt-4 sm:grid-cols-2 dark:border-white/10">
        <button type="button" disabled={!course.localPdfUrl} onClick={() => onOpen(course)} className="flex items-center justify-center gap-2 rounded-xl border border-slate-300/90 bg-white px-4 py-3 text-xs font-semibold text-slate-800 transition hover:border-[#2563eb] hover:text-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-100 dark:hover:border-blue-400/50 dark:hover:text-blue-300">
          <CourseIcon size={16} strokeWidth={1.65} />{course.localPdfUrl ? 'Ouvrir Partie Cours' : chapter.planned ? 'Cours · À ajouter' : 'Cours PDF indisponible'}
        </button>
        <button type="button" disabled={!td?.localPdfUrl} onClick={() => td && onOpen(td)} className="flex items-center justify-center gap-2 rounded-xl bg-[#1e3a8a] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-[#2563eb] dark:hover:bg-[#3b82f6] dark:disabled:bg-slate-800 dark:disabled:text-slate-400">
          <TdIcon size={16} strokeWidth={1.65} />{td?.localPdfUrl ? 'Ouvrir Partie TD' : chapter.planned ? 'TD · À ajouter' : td ? 'TD PDF indisponible' : 'TD non disponible'}
        </button>
      </div>
    </article>
  )
}
