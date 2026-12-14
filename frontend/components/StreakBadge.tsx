'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  STREAK_TIERS,
  StreakMark,
  getStreakTier,
  type StreakTierId,
} from '@/components/ui/nexora-icons'

export interface StreakBadgeProps {
  /** Number of days in the streak */
  count?: number
  /** Visual variant: 'navbar', 'compact', 'card', 'detailed' */
  variant?: 'navbar' | 'compact' | 'card' | 'detailed'
  /** Optional custom class name */
  className?: string
  /** Whether to show the label */
  showLabel?: boolean
}

export function AnimatedFlameIcon({
  size = 16,
  days = 1,
  tierId,
  className = '',
}: {
  size?: number
  days?: number
  tierId?: StreakTierId
  className?: string
}) {
  return <StreakMark size={size} days={days} tierId={tierId} className={`shrink-0 ${className}`} />
}

export function StreakTiersPopover({
  count,
  previewTier,
  onPreviewTier,
  onClose,
}: {
  count: number
  previewTier: StreakTierId | null
  onPreviewTier: (tierId: StreakTierId | null) => void
  onClose: () => void
}) {
  const activeTier = getStreakTier(count)
  const shownTier = getStreakTier(count, previewTier ?? undefined)
  const nextTier = STREAK_TIERS.find((t) => t.minDays > count)
  const prevMin = activeTier.minDays
  const nextProgress = nextTier
    ? Math.min(100, Math.max(4, Math.round(((count - prevMin) / Math.max(1, nextTier.minDays - prevMin)) * 100)))
    : 100

  return (
    <div
      role="dialog"
      aria-label="Paliers de couleurs du streak"
      className="fixed inset-x-3 top-[66px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[340px] max-w-[calc(100vw-24px)] z-50 overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-left text-slate-900 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl dark:border-white/15 dark:bg-[#0f172a] dark:text-slate-100"
    >
      {/* Hero Flame Showcase */}
      <div className="relative border-b border-slate-200/80 bg-slate-50/80 px-4 py-4 dark:border-white/10 dark:bg-white/[0.03]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-lg text-xs font-semibold text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
          aria-label="Fermer"
        >
          ✕
        </button>

        <div className="flex items-center gap-3.5 pr-7">
          <div
            className="relative flex size-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-white/10 dark:bg-[#162036]"
            style={{
              boxShadow:
                shownTier.id !== 'idle'
                  ? `0 0 22px -4px ${shownTier.glowColor}`
                  : undefined,
            }}
          >
            <StreakMark size={34} days={count} tierId={previewTier ?? undefined} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {previewTier ? 'Aperçu du palier' : 'Série en cours'}
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
                {count} {count > 1 ? 'jours' : 'jour'}
              </span>
              <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                · {shownTier.name.replace('Flamme ', '')}
              </span>
            </div>
          </div>
        </div>

        {/* Progress toward next tier */}
        {nextTier ? (
          <div className="mt-3.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Prochain palier : <strong className="text-slate-700 dark:text-slate-200">{nextTier.name}</strong></span>
              <span className="font-mono font-semibold tabular-nums">{count}/{nextTier.minDays} j</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${nextProgress}%`,
                  background: `linear-gradient(90deg, ${shownTier.topColors[0]}, ${shownTier.bottomColors[0]})`,
                }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[11px] font-semibold text-purple-600 dark:text-purple-300">
            Palier maximal atteint — régularité d’élite !
          </p>
        )}
      </div>

      {/* 2x2 Tier Grid — zero text truncation */}
      <div className="p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Paliers de couleurs
          </p>
          {previewTier && (
            <button
              type="button"
              onClick={() => onPreviewTier(null)}
              className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
            >
              Revenir à ma flamme
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {STREAK_TIERS.map((tier) => {
            const unlocked = count >= tier.minDays
            const isCurrent = activeTier.id === tier.id
            const isPreviewing = previewTier === tier.id
            const selected = isPreviewing || (!previewTier && isCurrent)
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onPreviewTier(isPreviewing ? null : tier.id)}
                className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                  selected
                    ? 'border-blue-500/50 bg-blue-50/70 ring-1 ring-blue-500/20 dark:border-blue-400/50 dark:bg-blue-500/10'
                    : 'border-slate-200/80 bg-slate-50/60 hover:border-slate-300 hover:bg-slate-100/80 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20 dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <StreakMark size={22} tierId={tier.id} className="shrink-0" />
                  <span
                    className={`whitespace-nowrap rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      unlocked
                        ? tier.pillClass
                        : 'border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400'
                    }`}
                  >
                    {tier.rangeLabel}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                    {tier.name.replace('Flamme ', '')}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-tight text-slate-500 dark:text-slate-400">
                    {tier.id === 'amber'
                      ? 'Jaune & Orange'
                      : tier.id === 'solar'
                        ? 'Corail & Rubis'
                        : tier.id === 'azure'
                          ? 'Cyan & Saphir'
                          : 'Violet & Indigo'}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function StreakBadge({
  count = 0,
  variant = 'compact',
  className = '',
  showLabel,
}: StreakBadgeProps) {
  const [open, setOpen] = useState(false)
  const [previewTier, setPreviewTier] = useState<StreakTierId | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
        setPreviewTier(null)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setPreviewTier(null)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const shouldShowLabel = showLabel !== undefined ? showLabel : variant === 'detailed' || variant === 'card'
  const tier = getStreakTier(count, previewTier ?? undefined)

  if (variant === 'navbar') {
    return (
      <div ref={wrapperRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold tabular-nums text-slate-800 transition hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer ${className}`}
          title={`Régularité : ${count} ${count > 1 ? 'jours' : 'jour'} (${tier.name}) — Cliquer pour voir les paliers`}
        >
          <StreakMark size={24} days={count} tierId={previewTier ?? undefined} />
          <span>{count}</span>
        </button>
        {open && (
          <StreakTiersPopover
            count={count}
            previewTier={previewTier}
            onPreviewTier={setPreviewTier}
            onClose={() => {
              setOpen(false)
              setPreviewTier(null)
            }}
          />
        )}
      </div>
    )
  }

  if (variant === 'card') {
    return (
      <div ref={wrapperRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-left transition hover:border-blue-400/50 cursor-pointer dark:border-white/10 dark:bg-slate-900/70 ${className}`}
        >
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 dark:border-white/10 dark:bg-white/5">
              <StreakMark size={22} days={count} tierId={previewTier ?? undefined} />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">Régularité</p>
              <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                {count} {count > 1 ? 'jours' : 'jour'}{' '}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">· {tier.name}</span>
              </p>
            </div>
          </div>
        </button>
        {open && (
          <StreakTiersPopover
            count={count}
            previewTier={previewTier}
            onPreviewTier={setPreviewTier}
            onClose={() => {
              setOpen(false)
              setPreviewTier(null)
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-bold tabular-nums text-slate-800 transition hover:bg-slate-100/80 dark:text-slate-100 dark:hover:bg-white/10 select-none cursor-pointer ${className}`}
        title={`${count} jours de révision consécutifs — Cliquer pour voir les paliers`}
      >
        <StreakMark size={22} days={count} tierId={previewTier ?? undefined} />
        <span>{shouldShowLabel ? `Série · ${count}` : count}</span>
      </button>
      {open && (
        <StreakTiersPopover
          count={count}
          previewTier={previewTier}
          onPreviewTier={setPreviewTier}
          onClose={() => {
            setOpen(false)
            setPreviewTier(null)
          }}
        />
      )}
    </div>
  )
}

export default StreakBadge
