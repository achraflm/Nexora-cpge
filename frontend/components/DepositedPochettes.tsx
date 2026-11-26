'use client'

import { useEffect, useState } from 'react'
import { CaretDown, FolderOpen } from '@phosphor-icons/react'
import { PochetteCard, pochetteGrid } from '@/components/PochetteCard'
import { studyWorkKinds, workFolderUrl, workTitle, type StudyWorkFolder } from '@/lib/study-work'

const copyStyles = {
  cours: { tag: 'COURS', gradient: 'linear-gradient(135deg, #082f49, #0369a1, #0c4a6e)', meshOrbs: ['#38bdf8', '#06b6d4'] },
  td: { tag: 'TD', gradient: 'linear-gradient(135deg, #1e1b4b, #4338ca, #1e1b4b)', meshOrbs: ['#818cf8', '#a855f7'] },
  concours: { tag: 'CNC', gradient: 'linear-gradient(135deg, #451a03, #b45309, #292524)', meshOrbs: ['#fbbf24', '#f97316'] },
  probleme: { tag: 'PROBLÈME', gradient: 'linear-gradient(135deg, #2e1065, #7e22ce, #3b0764)', meshOrbs: ['#a855f7', '#c084fc'] },
} as const satisfies Record<StudyWorkFolder['kind'], { tag: string; gradient: string; meshOrbs: readonly string[] }>

const copyDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Casablanca' })

export function DepositedPochettes({ search }: { search: string }) {
  const [folders, setFolders] = useState<StudyWorkFolder[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    fetch('/api/study-work', { signal: request.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error()
        setFolders(await response.json() as StudyWorkFolder[])
      })
      .catch(() => { if (!request.signal.aborted) setError(true) })
    return () => request.abort()
  }, [])
  const query = search.trim().toLocaleLowerCase('fr')
  const visible = folders.filter(folder => workTitle(folder).toLocaleLowerCase('fr').includes(query))

  if (error) return <p role="status" className="mb-6 text-sm text-slate-600 dark:text-slate-300">Les copies déposées sont momentanément indisponibles.</p>
  if (!visible.length) return null
  return <details className="group/copies mb-8">
    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900 transition-colors hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 dark:border-white/15 dark:bg-slate-900 dark:text-white dark:hover:border-indigo-400 [&::-webkit-details-marker]:hidden">
      <FolderOpen size={21} weight="duotone" className="shrink-0 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
      <span className="text-base font-bold">Copies déposées</span>
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:bg-white/10 dark:text-slate-200">{visible.length}</span>
      <CaretDown size={17} weight="bold" className="ml-auto shrink-0 text-slate-500 transition-transform group-open/copies:rotate-180 motion-reduce:transition-none dark:text-slate-300" aria-hidden="true" />
    </summary>
    <ul className={pochetteGrid + ' mt-5'}>
      {visible.map(folder => {
        const date = new Date(folder.updatedAt)
        return <li key={folder.kind + ':' + folder.resourceId} className="min-w-0">
          <PochetteCard
            {...copyStyles[folder.kind]}
            title={workTitle(folder)}
            subtitle="Copie déposée"
            coverTitle={studyWorkKinds[folder.kind]}
            subjectLabel={studyWorkKinds[folder.kind]}
            date={Number.isFinite(date.getTime()) ? copyDate.format(date) : ''}
            description={workTitle(folder)}
            formatLabel={folder.hasLatex ? 'LaTeX' : 'Photo'}
            detail={folder.hasLatex ? 'Transcription disponible' : 'Photo enregistrée'}
            href={workFolderUrl(folder)}
          />
        </li>
      })}
    </ul>
  </details>
}
