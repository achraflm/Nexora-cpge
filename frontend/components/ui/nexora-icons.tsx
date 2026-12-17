'use client'

import * as React from 'react'

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number
  strokeWidth?: number
}

function createIcon(
  displayName: string,
  render: (strokeWidth: number) => React.ReactNode,
  viewBox = '0 0 24 24',
) {
  const Component = React.forwardRef<SVGSVGElement, IconProps>(
    ({ size = 18, strokeWidth = 1.65, className = '', ...props }, ref) => (
      <svg
        ref={ref}
        width={size}
        height={size}
        viewBox={viewBox}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        {...props}
      >
        {render(strokeWidth)}
      </svg>
    ),
  )
  Component.displayName = displayName
  return Component
}

export type StreakTierId = 'idle' | 'amber' | 'solar' | 'azure' | 'prism'

export interface StreakTier {
  id: StreakTierId
  minDays: number
  rangeLabel: string
  name: string
  description: string
  /** Animated top & bottom stops (start -> mid -> start) */
  topColors: [string, string]
  bottomColors: [string, string]
  coreColor: string
  glowColor: string
  pillClass: string
}

export const STREAK_TIERS: readonly StreakTier[] = [
  {
    id: 'amber',
    minDays: 1,
    rangeLabel: '1 – 19 j',
    name: 'Flamme Dorée',
    description: 'Régularité lancée · Jaune & Orange',
    topColors: ['#fb923c', '#f97316'],
    bottomColors: ['#ea580c', '#dc2626'],
    coreColor: '#fef9c3',
    glowColor: 'rgba(234, 88, 12, 0.38)',
    pillClass:
      'border-amber-500/35 bg-amber-50 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200',
  },
  {
    id: 'solar',
    minDays: 20,
    rangeLabel: '20 – 49 j',
    name: 'Flamme Solaire',
    description: 'Cap des 20 jours · Corail & Rubis',
    topColors: ['#fb7185', '#f43f5e'],
    bottomColors: ['#e11d48', '#be123c'],
    coreColor: '#fef3c7',
    glowColor: 'rgba(225, 29, 72, 0.42)',
    pillClass:
      'border-rose-500/35 bg-rose-50 text-rose-900 dark:border-rose-400/40 dark:bg-rose-400/15 dark:text-rose-200',
  },
  {
    id: 'azure',
    minDays: 50,
    rangeLabel: '50 – 99 j',
    name: 'Flamme Azur',
    description: 'Cap des 50 jours · Cyan & Saphir',
    topColors: ['#38bdf8', '#0ea5e9'],
    bottomColors: ['#2563eb', '#1d4ed8'],
    coreColor: '#f0f9ff',
    glowColor: 'rgba(37, 99, 235, 0.45)',
    pillClass:
      'border-sky-500/35 bg-sky-50 text-sky-900 dark:border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-200',
  },
  {
    id: 'prism',
    minDays: 100,
    rangeLabel: '100+ j',
    name: 'Flamme Prismatique',
    description: 'Discipline d’élite · Violet & Indigo',
    topColors: ['#d946ef', '#a855f7'],
    bottomColors: ['#6366f1', '#4338ca'],
    coreColor: '#fdf4ff',
    glowColor: 'rgba(168, 85, 247, 0.48)',
    pillClass:
      'border-purple-500/35 bg-purple-50 text-purple-900 dark:border-purple-400/40 dark:bg-purple-400/15 dark:text-purple-200',
  },
] as const

export const IDLE_STREAK_TIER: StreakTier = {
  id: 'idle',
  minDays: 0,
  rangeLabel: '0 j',
  name: 'En attente',
  description: 'Ouvrez un cours ou un TD pour lancer la série',
  topColors: ['#cbd5e1', '#cbd5e1'],
  bottomColors: ['#94a3b8', '#94a3b8'],
  coreColor: '#f1f5f9',
  glowColor: 'transparent',
  pillClass:
    'border-slate-200/90 bg-slate-50 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-slate-200',
}

export function getStreakTier(days = 0, overrideId?: StreakTierId): StreakTier {
  if (overrideId) {
    if (overrideId === 'idle') return IDLE_STREAK_TIER
    return STREAK_TIERS.find((t) => t.id === overrideId) ?? STREAK_TIERS[0]
  }
  if (days >= 100) return STREAK_TIERS[3]
  if (days >= 50) return STREAK_TIERS[2]
  if (days >= 20) return STREAK_TIERS[1]
  if (days >= 1) return STREAK_TIERS[0]
  return IDLE_STREAK_TIER
}

export interface StreakMarkProps extends IconProps {
  /** Number of consecutive days (controls color tier: 1-19, 20-49, 50-99, 100+) */
  days?: number
  /** Force a specific tier for previews */
  tierId?: StreakTierId
  /** Disable SVG color animation when needed */
  animated?: boolean
}

/**
 * Apple / SF-style solid sculpted flame for Streak with animated tier gradients.
 */
export const StreakMark = React.forwardRef<SVGSVGElement, StreakMarkProps>(
  ({ size = 18, days, tierId, animated = true, className = '', strokeWidth: _strokeWidth, style, ...props }, ref) => {
    const rawId = React.useId().replace(/:/g, '')
    const gradId = `nexora-streak-${rawId}`
    const coreGradId = `nexora-streak-core-${rawId}`
    const resolvedDays = days !== undefined ? days : tierId ? undefined : 1
    const tier = getStreakTier(resolvedDays ?? 0, tierId)
    const isAnimated = animated && tier.id !== 'idle'

    return (
      <svg
        ref={ref}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        overflow="visible"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        style={{
          filter: tier.id !== 'idle' ? `drop-shadow(0 2px 4px ${tier.glowColor})` : undefined,
          ...style,
        }}
        {...props}
      >
        <defs>
          <linearGradient id={gradId} x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={tier.topColors[0]}>
              {isAnimated && (
                <animate
                  attributeName="stop-color"
                  values={`${tier.topColors[0]};${tier.topColors[1]};${tier.bottomColors[0]};${tier.topColors[0]}`}
                  dur="2.8s"
                  repeatCount="indefinite"
                />
              )}
            </stop>
            <stop offset="100%" stopColor={tier.bottomColors[0]}>
              {isAnimated && (
                <animate
                  attributeName="stop-color"
                  values={`${tier.bottomColors[0]};${tier.bottomColors[1]};${tier.topColors[1]};${tier.bottomColors[0]}`}
                  dur="2.8s"
                  repeatCount="indefinite"
                />
              )}
            </stop>
          </linearGradient>
          <linearGradient id={coreGradId} x1="12" y1="11.4" x2="12" y2="20.3" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
            <stop offset="45%" stopColor={tier.coreColor} />
            <stop offset="100%" stopColor={tier.topColors[0]} />
          </linearGradient>
        </defs>
        <path
          className={isAnimated ? 'nexora-flame-outer' : undefined}
          d="M12.8 2.1c.2 2.4-.9 4.2-2.2 5.6-.7.8-1.4 1.5-1.7 2.4-.2.7-.1 1.4.2 2-.6-.3-1.2-1-1.4-2.1-.1-.4-.1-.8 0-1.2-1.4 1.3-2.4 3.4-2.4 5.7 0 4.1 3 7.2 6.7 7.2 3.8 0 6.7-3.1 6.7-7.2 0-4.5-2.9-8.5-5.9-12.4Z"
          fill={`url(#${gradId})`}
        />
        <path
          className={isAnimated ? 'nexora-flame-core' : undefined}
          d="M12.2 11.4c-.2 1.3-1 2.2-1.8 3.1-.7.8-1.2 1.7-1.2 2.8 0 1.7 1.3 3 2.9 3s2.9-1.3 2.9-3c0-2-1.4-3.8-2.8-5.9Z"
          fill={`url(#${coreGradId})`}
        />
      </svg>
    )
  },
)
StreakMark.displayName = 'StreakMark'

/** Editorial open monograph for Cours */
export const CourseIcon = createIcon('CourseIcon', () => (
  <>
    <path
      d="M3.75 5.75C3.75 4.92 4.42 4.25 5.25 4.25H9.25C10.77 4.25 12 5.48 12 7V19.5C12 18.4 11.1 17.5 10 17.5H5.25C4.42 17.5 3.75 16.83 3.75 16V5.75Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <path d="M20.25 5.75C20.25 4.92 19.58 4.25 18.75 4.25H14.75C13.23 4.25 12 5.48 12 7V19.5C12 18.4 12.9 17.5 14 17.5H18.75C19.58 17.5 20.25 16.83 20.25 16V5.75Z" />
    <path d="M6.75 8.5H9.25" />
    <path d="M6.75 11.75H9.25" />
    <path d="M14.75 8.5H17.25" />
    <path d="M14.75 11.75H17.25" />
  </>
))

/** Ruled exercise sheet with precision proof check for TD / Exercices */
export const TdIcon = createIcon('TdIcon', () => (
  <>
    <rect
      x="4.5"
      y="3.5"
      width="13.5"
      height="17"
      rx="2.5"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <path d="M8 8.25H14.5" />
    <path d="M8 11.75H12.5" />
    <path d="M8 15.25H10.75" />
    <path d="M13.5 16.25L15.4 18.15L19.75 13.4" />
  </>
))

/** Archival exam dossier for Annales / Concours */
export const AnnalesIcon = createIcon('AnnalesIcon', () => (
  <>
    <path
      d="M6 3.75H14.5L18.75 8V18.75C18.75 19.58 18.08 20.25 17.25 20.25H6C5.17 20.25 4.5 19.58 4.5 18.75V5.25C4.5 4.42 5.17 3.75 6 3.75Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <path d="M14.25 3.75V8.25H18.75" />
    <path d="M8 11.75H15.25" />
    <path d="M8 15.25H12.75" />
  </>
))

/** Classical problem / demonstration compass-stylus */
export const ProblemsIcon = createIcon('ProblemsIcon', () => (
  <>
    <path
      d="M4.75 19.25L8.6 18.15L18.4 8.35C19.2 7.55 19.2 6.25 18.4 5.45L18.55 5.6C17.75 4.8 16.45 4.8 15.65 5.6L5.85 15.4L4.75 19.25Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M13.75 7.5L16.5 10.25" />
    <path d="M12.5 19.25H19.5" />
  </>
))

/** Editorial bento grid for Dashboard */
export const DashboardIcon = createIcon('DashboardIcon', () => (
  <>
    <rect x="3.75" y="3.75" width="7.25" height="9.25" rx="2" fill="currentColor" fillOpacity="0.12" />
    <rect x="13" y="3.75" width="7.25" height="5.25" rx="2" />
    <rect x="13" y="11" width="7.25" height="9.25" rx="2" fill="currentColor" fillOpacity="0.12" />
    <rect x="3.75" y="15" width="7.25" height="5.25" rx="2" />
  </>
))

/** Structured QCM / Quiz icon (replaces generic Sparkles) */
export const QcmIcon = createIcon('QcmIcon', () => (
  <>
    <rect x="3.75" y="4.25" width="16.5" height="15.5" rx="2.5" fill="currentColor" fillOpacity="0.08" />
    <path d="M7.5 9.25L9 10.75L11.5 8" />
    <path d="M14 9.5H16.75" />
    <circle cx="9.25" cy="14.75" r="1.35" />
    <path d="M14 14.75H16.75" />
  </>
))

/** Minimalist support / correspondence envelope for Contact */
export const ContactIcon = createIcon('ContactIcon', () => (
  <>
    <rect x="3.75" y="5.5" width="16.5" height="13" rx="2.5" fill="currentColor" fillOpacity="0.09" />
    <path d="M5 7.25L12 12.5L19 7.25" />
  </>
))

/** Precision chronometer for revision time */
export const RevisionTimeIcon = createIcon('RevisionTimeIcon', () => (
  <>
    <circle cx="12" cy="13" r="7.25" fill="currentColor" fillOpacity="0.1" />
    <path d="M12 9.25V13L14.5 14.5" />
    <path d="M9.75 3.5H14.25" />
  </>
))

/** Submitted manuscript copy */
export const SubmittedCopyIcon = createIcon('SubmittedCopyIcon', () => (
  <>
    <path
      d="M6.25 3.75H14.25L18.25 7.75V18.75C18.25 19.58 17.58 20.25 16.75 20.25H6.25C5.42 20.25 4.75 19.58 4.75 18.75V5.25C4.75 4.42 5.42 3.75 6.25 3.75Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <path d="M14 3.75V8H18.25" />
    <path d="M9 14L11.2 16.1L15 11.75" />
  </>
))

/** Validated exercises badge */
export const ValidatedCheckIcon = createIcon('ValidatedCheckIcon', () => (
  <>
    <rect x="4" y="4" width="16" height="16" rx="4.5" fill="currentColor" fillOpacity="0.1" />
    <path d="M8.5 12.25L10.85 14.6L15.75 9.5" />
  </>
))

/** Best streak record medal */
export const RecordMedalIcon = createIcon('RecordMedalIcon', () => (
  <>
    <circle cx="12" cy="9.5" r="5" fill="currentColor" fillOpacity="0.12" />
    <path d="M9.25 13.75L8 20.25L12 18.25L16 20.25L14.75 13.75" />
    <path d="M12 7.5V11.5" />
    <path d="M10.25 9.5H13.75" />
  </>
))

/** Calendar grid for regularity & activity heatmap */
export const RegularityIcon = createIcon('RegularityIcon', () => (
  <>
    <rect x="3.75" y="5.25" width="16.5" height="15" rx="2.5" fill="currentColor" fillOpacity="0.09" />
    <path d="M3.75 9.75H20.25" />
    <path d="M8.25 3.5V6.75" />
    <path d="M15.75 3.5V6.75" />
    <path d="M8.75 14.5L10.75 16.5L15.25 12.25" />
  </>
))

/** Mathematical formula / sigma emblem for exercises practice */
export const FormulaPracticeIcon = createIcon('FormulaPracticeIcon', () => (
  <>
    <rect x="3.75" y="3.75" width="16.5" height="16.5" rx="3" fill="currentColor" fillOpacity="0.08" />
    <path d="M15.75 8H8.75L13.25 12L8.75 16H15.75" />
  </>
))

/** Active cadence pulse bar (static, architectural — no pulsing Zap) */
export const CadenceIcon = createIcon('CadenceIcon', () => (
  <>
    <path d="M4.5 16.5V12.5" />
    <path d="M9.5 16.5V8.5" />
    <path d="M14.5 16.5V10.5" />
    <path d="M19.5 16.5V6" />
  </>
))
