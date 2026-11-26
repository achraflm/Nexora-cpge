'use client'

import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { FilePdf, FileText, Sparkle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export const pochetteGrid = 'grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3'

type CardProps = {
  title: string
  subtitle: string
  subjectLabel: string
  tag: string
  date: string
  gradient: string
  meshOrbs: readonly string[]
  coverTitle: string
  coverBadge?: string
  description: string
  formatLabel: string
  detail: string
} & (
  | { href: string; onOpen?: never; openId?: never; actions?: never }
  | { href?: never; onOpen: () => void; openId: string; actions: ReactNode }
)

const actionStyle = 'flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/70 text-slate-800 shadow-lg backdrop-blur-md transition-all duration-200 group-hover:scale-110 group-hover:border-indigo-400 group-hover:bg-indigo-600 group-hover:text-white dark:border-white/30 dark:bg-white/15 dark:text-white'

export function PochetteCard(props: CardProps) {
  const reducedMotion = useReducedMotion()
  const { actions, coverBadge, coverTitle, date, description, detail, formatLabel, gradient, href, meshOrbs, onOpen, openId, subjectLabel, subtitle, tag, title } = props
  const openLabel = 'Ouvrir ' + title
  const sparkle = <Sparkle size={18} weight="fill" aria-hidden="true" className="text-amber-500 dark:text-amber-300 group-hover:text-white" />
  const CoverIcon = href ? FileText : FilePdf
  return (
    <motion.div
      whileHover={reducedMotion ? undefined : { y: -6, scale: 1.01 }}
      transition={{ duration: 0.25 }}
      onClick={onOpen}
      className="group relative h-[380px] w-full cursor-pointer select-none rounded-3xl"
    >
      {actions && <div className="absolute right-4 top-3 z-30 flex gap-2">{actions}</div>}
      <div className="absolute inset-0 z-0 overflow-hidden rounded-3xl shadow-xl transition-shadow group-hover:shadow-2xl"
        style={{ clipPath: 'url(#folder-tab-back)', background: gradient }}>
        <div className="pointer-events-none absolute -top-12 -right-8 size-44 rounded-full opacity-60 blur-3xl" style={{ backgroundColor: meshOrbs[0] }} />
        <div className="pointer-events-none absolute top-16 -left-10 size-48 rounded-full opacity-45 blur-2xl" style={{ backgroundColor: meshOrbs[1] }} />
        <div className="absolute top-1 right-5 flex items-center gap-1.5 font-mono text-xs font-bold text-white/90">
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />{tag}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-6 bottom-0 z-10">
        <div className="absolute top-4 left-6 right-8 h-[170px] rotate-[-1.5deg] rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-md transition-transform duration-300 group-hover:-translate-y-4 group-hover:-rotate-3 dark:border-white/10 dark:bg-slate-800/90">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5 font-mono text-xs font-bold dark:border-white/10">
            <span className="truncate text-slate-800 dark:text-slate-300">{coverTitle}</span>
            {coverBadge && <span className="shrink-0 text-amber-600 dark:text-amber-400">{coverBadge}</span>}
          </div>
          <div className="mt-2 space-y-1.5 opacity-50" aria-hidden="true">
            <div className="h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <div className="h-1.5 w-4/5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <div className="h-1.5 w-3/5 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
        <div className="absolute top-8 left-9 right-5 h-[175px] rotate-[1.5deg] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl transition-transform duration-300 group-hover:-translate-y-7 group-hover:rotate-2 dark:border-white/15 dark:bg-slate-900/95">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5 font-mono text-xs dark:border-white/10">
            <span className="truncate font-bold text-indigo-600 dark:text-indigo-400">{subtitle}</span>
            <CoverIcon size={14} weight="fill" aria-hidden="true" className="shrink-0 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
          <div className="mt-3 flex justify-between gap-2 border-t border-slate-200/80 pt-1.5 font-mono text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
            <span>{formatLabel}</span><span>{subjectLabel}</span>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 top-[110px] z-20 flex flex-col justify-between rounded-b-3xl border border-white/60 bg-white/40 p-6 shadow-2xl backdrop-blur-xl transition-colors group-hover:border-white/80 group-hover:bg-white/55 dark:border-white/20 dark:bg-white/10 dark:group-hover:border-white/35 dark:group-hover:bg-white/15"
        style={{ clipPath: 'url(#folder-front-pocket)' }}>
        <div className="flex items-center justify-between gap-2 pt-3">
          <span className="rounded-full border border-white/80 bg-white/70 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-900 dark:border-white/15 dark:bg-white/10 dark:text-white">{subjectLabel}</span>
          <span className="text-right font-mono text-xs font-medium text-slate-700 dark:text-slate-300">{date}</span>
        </div>
        <div className="flex items-end justify-between gap-3 pt-4">
          <div className="min-w-0">
            <h3 title={title} className="line-clamp-2 break-words text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">{title}</h3>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
              <FileText size={13} weight="bold" aria-hidden="true" className="shrink-0 text-indigo-600 dark:text-indigo-400" />
              {detail}
            </div>
          </div>
          {href ? <span className={actionStyle} aria-hidden="true">{sparkle}</span> :
            <button id={openId} type="button" aria-label={openLabel} className={actionStyle + ' cursor-pointer'}
              onClick={event => { event.stopPropagation(); onOpen?.() }}>{sparkle}</button>}
        </div>
      </div>
      {href && <Link href={href} aria-label={openLabel}
        className="absolute inset-0 z-30 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-400" />}
    </motion.div>
  )
}
