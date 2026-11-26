'use client'

import {
  ArrowCounterClockwise,
  BookOpenText,
  Eye,
  EyeSlash,
  FilePdf,
  Flag,
  Lightbulb,
  LockOpen,
  SealCheck,
  Sparkle,
  Star,
} from '@phosphor-icons/react'
import type { CourseExercise } from '@/lib/course-types'
import { CourseLatex } from '@/components/CourseLatex'
import { MathFormula } from '@/components/MathFormula'

type Rating = NonNullable<CourseExercise['evalStatus']>

export function ExercisePracticeCard({
  exercise: exo, hintCount, isSolOpen, currentEval, isSaving, ratingError,
  onReport, onOpenPdf, onHint, onToggleSolution, onRate,
}: {
  exercise: CourseExercise
  hintCount: number
  isSolOpen: boolean
  currentEval?: Rating
  isSaving: boolean
  ratingError?: string
  onReport: () => void
  onOpenPdf: (part: 'statement' | 'correction') => void
  onHint: () => void
  onToggleSolution: () => void
  onRate: (rating: Rating) => Promise<void>
}) {
  return (
    <article
      id={exo.id}
      className="glowing-card relative overflow-hidden rounded-2xl p-5 shadow-lg transition"
    >
      {/* Header: Ref, Source, Difficulty, Erratum */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#3978F6]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#2866dc] dark:bg-[#3978F6]/30 dark:text-[#9cc0ff]">
            {exo.refCode}
          </span>
          {!exo.published && <span className="text-xs font-bold text-[#172033] dark:text-[#eaf2ff]">{exo.source}</span>}
        </div>

        <div className="flex items-center gap-3">
          <div
            role="img"
            aria-label={`Difficulté : ${exo.difficultyStars}/4`}
            title={`Difficulté : ${exo.difficultyStars}/4`}
            className="inline-flex items-center gap-0.5 rounded-lg bg-amber-500/10 px-1.5 py-1 ring-1 ring-inset ring-amber-500/15"
          >
            {Array.from({ length: 4 }).map((_, sIdx) => (
              <Star
                key={sIdx}
                aria-hidden="true"
                size={15}
                weight={sIdx < exo.difficultyStars ? 'duotone' : 'regular'}
                className={sIdx < exo.difficultyStars ? 'text-amber-700 dark:text-amber-300' : 'text-slate-400 dark:text-slate-500'}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onReport}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-[#71809A] transition hover:border-rose-400 hover:text-rose-600 dark:border-white/10 dark:text-[#91a9c8] dark:hover:text-rose-400"
          >
            <Flag aria-hidden="true" size={16} weight="duotone" className="shrink-0" />
            <span>Signaler une erreur</span>
          </button>
        </div>
      </div>

      <h3 className="mt-3 text-sm font-bold text-[#172033] dark:text-white">
        {exo.title}
      </h3>
      {exo.published && <div className="mt-2 flex flex-wrap gap-2">
        {exo.published.statementPdfUrl && (
          <button type="button" className="ui-button-secondary" onClick={() => onOpenPdf('statement')}>
            <FilePdf aria-hidden="true" size={18} weight="duotone" className="shrink-0 text-blue-700 dark:text-blue-300" />
            Énoncé PDF
          </button>
        )}
        {exo.published.correctionPdfUrl && (
          <button type="button" className="ui-button-secondary" onClick={() => onOpenPdf('correction')}>
            <FilePdf aria-hidden="true" size={18} weight="duotone" className="shrink-0 text-emerald-700 dark:text-emerald-300" />
            Corrigé PDF
          </button>
        )}
        {!exo.published.correctionPdfUrl && <span className="text-sm">Corrigé PDF indisponible.</span>}
      </div>}

      {/* Statement with KaTeX */}
      <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-white/70 p-4 text-xs sm:text-[13px] leading-relaxed dark:border-white/10 dark:bg-white/5">
        {exo.published ? <CourseLatex value={exo.statement} className="font-medium" /> : <p className="font-medium">{exo.statement}</p>}
        {exo.statementMath && exo.statementMath.length > 0 && (
          <div className="my-2 space-y-1.5 text-center">
            {exo.statementMath.map((m, mIdx) => (
              <MathFormula key={mIdx} math={m} block />
            ))}
          </div>
        )}
      </div>

      {/* Progressive hints & Solutions */}
      <div className="mt-4 space-y-3">
        {/* Indications */}
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 transition dark:border-amber-400/20 dark:bg-amber-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:text-amber-300">
                <Lightbulb aria-hidden="true" size={19} weight="duotone" />
              </span>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                Indications méthodologiques ({hintCount}/{exo.hints.length})
              </span>
            </div>

            <button
              type="button"
              onClick={onHint}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-white shadow-xs transition hover:bg-amber-600 active:scale-95"
            >
              <LockOpen aria-hidden="true" size={16} weight="duotone" className="shrink-0" />
              <span>
                {hintCount === 0
                  ? 'Débloquer une indication'
                  : hintCount < exo.hints.length
                  ? 'Débloquer indice suivant'
                  : 'Tous les indices débloqués'}
              </span>
            </button>
          </div>

          {hintCount > 0 && (
            <div className="mt-3 space-y-2 border-t border-amber-300/40 pt-2.5 dark:border-amber-500/20">
              {exo.hints.slice(0, hintCount).map((hint, hIdx) => (
                <div key={hIdx} className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200">
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
                    {hIdx + 1}
                  </span>
                  {exo.published ? <CourseLatex value={hint} className="leading-snug" /> : <p className="leading-snug">{hint}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Corrigé détaillé */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 transition dark:border-emerald-500/20 dark:bg-emerald-500/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-300">
                <BookOpenText aria-hidden="true" size={19} weight="duotone" />
              </span>
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                Corrigé détaillé pas à pas
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleSolution}
              aria-expanded={isSolOpen}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95"
            >
              {isSolOpen
                ? <EyeSlash aria-hidden="true" size={16} weight="duotone" className="shrink-0" />
                : <Eye aria-hidden="true" size={16} weight="duotone" className="shrink-0" />}
              <span>{isSolOpen ? 'Masquer la solution' : 'Voir le corrigé détaillé'}</span>
            </button>
          </div>

          {isSolOpen && (
            <div className="mt-3 space-y-3 border-t border-emerald-500/30 pt-3 text-xs leading-relaxed dark:border-emerald-500/20">
              {exo.solutionSteps.map((step, sIdx) => (
                <div key={sIdx} className="rounded-lg bg-white/70 p-3 dark:bg-white/5">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    {step.stepTitle}
                  </p>
                  {exo.published
                    ? <CourseLatex value={step.content} className="mt-1 text-sm text-slate-800 dark:text-slate-200" />
                    : <p className="mt-1 text-slate-800 dark:text-slate-200">{step.content}</p>}
                  {step.math && <MathFormula math={step.math} block />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Auto-évaluation */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 dark:border-white/10">
        <span className="text-xs font-semibold text-[#71809A] dark:text-[#91a9c8]">
          Auto-évaluation de l’exercice :
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            aria-pressed={currentEval === 'mastered'}
            onClick={() => void onRate('mastered')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              currentEval === 'mastered'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30'
            }`}
          >
            <SealCheck aria-hidden="true" size={17} weight="duotone" className="shrink-0" />
            <span>Maîtrisé</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            aria-pressed={currentEval === 'with_help'}
            onClick={() => void onRate('with_help')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              currentEval === 'with_help'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'border border-amber-500/40 text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30'
            }`}
          >
            <Sparkle aria-hidden="true" size={17} weight="duotone" className="shrink-0" />
            <span>Avec aide</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            aria-pressed={currentEval === 'review'}
            onClick={() => void onRate('review')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              currentEval === 'review'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'border border-rose-500/40 text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30'
            }`}
          >
            <ArrowCounterClockwise aria-hidden="true" size={17} weight="duotone" className="shrink-0" />
            <span>À revoir</span>
          </button>
        </div>
      </div>
      {ratingError && <p className="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{ratingError}</p>}
    </article>
  )
}
