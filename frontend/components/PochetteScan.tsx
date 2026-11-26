'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Check, Download, Eye, List, LoaderCircle, Sparkles } from 'lucide-react'
import { ReadingPane } from './digital-workspace/DocumentReader'
import { ReviewEditor } from './digital-workspace/ReviewEditor'
import { discardPochetteScan, documentPath, pending, waitForPochetteScanUpload, workspaceApi, workspaceGet, workspaceWrite, type Detail, type Version } from '@/lib/digital-workspace'
import type { PochetteScan as Scan } from '@/lib/pochette-storage'
import type { StudyWorkDepositContext } from '@/lib/study-work'
import { needsRecognitionReview } from '../../shared/digitization/contracts'

const WAIT_STAGES = [
  { label: 'Prétraitement & redressement', thresholdSec: 0 },
  { label: 'Détection du texte et des formules', thresholdSec: 6 },
  { label: 'Reconnaissance manuscrite & LaTeX', thresholdSec: 18 },
  { label: 'Mise en page et vérification', thresholdSec: 36 },
] as const

const WAIT_TIPS = [
  'Astuce : une photo bien éclairée, prise à plat, améliore nettement la reconnaissance des exposants et indices.',
  'Rappel CNC : vérifiez toujours les signes, bornes d’intégrales et indices après la transcription automatique.',
  'Le moteur Nexora Next Vision combine reconnaissance manuscrite française (HTR) et deux modèles LaTeX en parallèle.',
  'Astuce : vous pourrez comparer chaque formule côte à côte avec l’original avant de valider la fiche.',
  'Info : la première numérisation charge les poids ONNX en mémoire ; les pages suivantes sont plus rapides.',
] as const

export function PochetteScan<T extends Pick<Scan, 'id' | 'name' | 'confirmed'>>({ scan, uploading = false, work, onConfirmed, onDiscarded, compact = false, workspace = false, headerActions }: {
  scan: T
  compact?: boolean
  workspace?: boolean
  headerActions?: ReactNode
  uploading?: boolean
  work?: StudyWorkDepositContext
  onConfirmed?: (scan: T) => Promise<void>
  onDiscarded?: (id: string) => Promise<void>
}) {
  const path = documentPath(scan.id)
  const [detail, setDetail] = useState<Detail>()
  const [version, setVersion] = useState<Version>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [versionError, setVersionError] = useState('')
  const [reload, setReload] = useState(0)
  const [follow, setFollow] = useState(false)
  const [review, setReview] = useState(false)
  const [reviewedVersion, setReviewedVersion] = useState<number>()
  const [showDraftFormulas, setShowDraftFormulas] = useState(true)
  const [pageNumber, setPageNumber] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [elapsedSec, setElapsedSec] = useState(0)
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      await waitForPochetteScanUpload(scan.id)
      signal?.throwIfAborted()
      const result = await workspaceGet<Detail>(path, signal)
      if (!signal?.aborted) {
        setDetail(result)
        setLoadError('')
      }
    } catch (failure) {
      if (!signal?.aborted) setLoadError((failure as Error).message || 'Impossible de consulter le dépôt.')
    }
  }, [path, scan.id])

  useEffect(() => {
    if (uploading) return
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, reload, uploading])

  const hasPending = detail?.jobs.some(pending)
  useEffect(() => {
    if (!hasPending) return
    const controller = new AbortController()
    const timer = setInterval(() => void load(controller.signal), 800)
    return () => { clearInterval(timer); controller.abort() }
  }, [hasPending, load])

  const number = detail?.validated ?? detail?.latest
  const validated = detail?.validated
  useEffect(() => {
    if (!number) return
    const controller = new AbortController()
    workspaceGet<Version>(path + '/versions/' + number, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        setVersion(result)
        setVersionError('')
      }
    }, failure => {
      if (!controller.signal.aborted) setVersionError(failure.message || 'Impossible de charger la transcription.')
    })
    return () => controller.abort()
  }, [number, path, reload, validated])

  useEffect(() => {
    if (validated && !scan.confirmed && onConfirmed) {
      void onConfirmed(scan).catch(failure => setError(failure.message))
    }
  }, [validated, onConfirmed, scan])

  async function act(action: 'confirm' | 'cancel' | 'pdf' | 'rerun') {
    setBusy(true)
    setError('')
    try {
      if (action === 'cancel') {
        await discardPochetteScan(scan.id)
        await onDiscarded?.(scan.id)
        return
      }
      if (action === 'confirm') {
        await workspaceWrite(path + '/scan', 'POST', { version: number, work, reviewed: reviewedVersion === number })
      } else if (action === 'rerun') {
        if (!detail) return
        if (workspace) await workspaceWrite(path + '/processing', 'POST', { action: 'start', provider: 'cv' })
        else await workspaceWrite(path + '/scan', 'POST', { action: 'rerun', base: detail.latest })
        setReviewedVersion(undefined)
      } else {
        await workspaceWrite(path + '/exports', 'POST', { format: 'PDF' })
      }
      await load()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const process = detail?.jobs.find(job => job.kind === 'PROCESS')
  const pdf = detail?.jobs.find(job => job.kind === 'PDF')
  const shown = version?.number === number ? version : undefined
  const confirmed = Boolean(validated || scan.confirmed)
  const compiling = Boolean(process && pending(process))
  const processError = process?.state === 'FAILED'
    ? process.error || 'La compilation de l’image a échoué.'
    : process?.state === 'CANCELLED' ? 'La compilation de l’image a été interrompue.' : ''
  const resultError = detail && !number && !compiling && !processError ? 'Aucune transcription n’est disponible.' : ''
  const readError = loadError || versionError
  const waiting = uploading || compiling || (!shown && !readError && !processError && !resultError)

  useEffect(() => {
    if (!waiting) {
      setElapsedSec(0)
      return
    }
    const startedAt = Date.now()
    const tick = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => clearInterval(tick)
  }, [waiting])

  const progressPct = uploading
    ? Math.min(25, 8 + elapsedSec * 4)
    : Math.min(94, Math.round(12 + 82 * (1 - Math.exp(-elapsedSec / 22))))
  const activeStageIndex = WAIT_STAGES.reduce((acc, item, index) => (elapsedSec >= item.thresholdSec ? index : acc), 0)
  const currentTip = WAIT_TIPS[Math.floor(elapsedSec / 7) % WAIT_TIPS.length]
  const slowWarning = waiting && !uploading && elapsedSec >= 60
  const status = uploading ? 'Veuillez patienter pendant l’envoi de l’image.'
    : !confirmed ? 'Veuillez patienter pendant la compilation de l’image.' : 'Chargement de la transcription…'
  const page = detail?.pages.find(item => item.number === pageNumber) ?? detail?.pages[0]
  const original = detail?.originals.length === 1 ? detail.originals[0] : detail?.originals.find(file => file.ordinal === page?.number)
  const blocks = shown?.blocks.filter(block => block.page === (page?.number ?? 1)) ?? []
  const flaggedCount = shown?.blocks.filter(needsRecognitionReview).length ?? 0
  const warnings = shown?.warnings ?? []
  const needsReview = flaggedCount > 0 || warnings.length > 0
  const showReview = review && Boolean(page && shown)

  const comparisonLabel = showReview ? 'Retour à la transcription' : confirmed ? 'Comparer avec l’original' : 'Comparer et corriger'
  return <article className={compact ? 'sheet-card pochette-scan min-w-0' : 'pochette-scan min-w-0 space-y-3 rounded-xl border border-slate-200 p-4 text-sm dark:border-white/15'}>
    {compact ? <header className="sheet-card-header">
      <h3 className="sheet-block-title">{scan.name}</h3>
      <div className="sheet-tools">
        {shown && page && <button type="button" className="sheet-icon" aria-label={comparisonLabel} title={comparisonLabel} aria-pressed={showReview} onClick={() => setReview(value => !value)}><Eye size={17} /></button>}
        {original && <a className="sheet-icon" href={workspaceApi + path + '/source/' + original.ordinal} download title="Télécharger l’original" aria-label="Télécharger l’original"><Download size={17} /></a>}
        {blocks.length > 1 && !showReview && <button type="button" className="sheet-icon" title="Suivre les lignes" aria-label="Suivre les lignes" aria-pressed={follow} onClick={() => setFollow(value => !value)}><List size={17} /></button>}
        {headerActions}
      </div>
    </header> : <h3 className="break-words font-semibold">{scan.name}</h3>}
    {waiting && <div role="status" className="space-y-3 rounded-xl border border-blue-200/70 bg-slate-50 p-4 dark:border-blue-400/20 dark:bg-white/[0.06]">
      <div className="flex items-start gap-2.5">
        <LoaderCircle className="mt-0.5 shrink-0 text-blue-600 motion-safe:animate-spin dark:text-blue-400" size={18} aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{status}</p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {compiling && process?.stage ? process.stage : WAIT_STAGES[activeStageIndex].label}
          </p>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10" aria-hidden="true">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-700 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {!uploading && <ol className="grid grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
        {WAIT_STAGES.map((stage, index) => {
          const done = index < activeStageIndex
          const active = index === activeStageIndex
          return (
            <li
              key={stage.label}
              className={`flex items-center gap-1.5 rounded-md px-2 py-1 ${
                done
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : active
                    ? 'bg-blue-500/15 font-medium text-blue-800 dark:text-blue-200'
                    : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {done ? <Check size={12} className="shrink-0" aria-hidden="true" /> : <span className={`size-1.5 shrink-0 rounded-full ${active ? 'bg-blue-500 animate-pulse' : 'bg-current opacity-40'}`} />}
              <span className="truncate">{stage.label}</span>
            </li>
          )
        })}
      </ol>}

      <div className="flex items-start gap-2 rounded-lg bg-white/70 px-3 py-2 text-xs text-slate-600 dark:bg-black/20 dark:text-slate-300">
        <Sparkles size={14} className="mt-0.5 shrink-0 text-amber-500" aria-hidden="true" />
        <p>{currentTip}</p>
      </div>

      {slowWarning && !confirmed && onDiscarded && <div className="flex justify-end">
        <button type="button" className="ui-button-secondary text-xs" disabled={busy} onClick={() => void act('cancel')}>
          Abandonner le dépôt
        </button>
      </div>}
    </div>}
    {!waiting && shown && !confirmed && <div role="status" className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
      <p className="font-semibold">Brouillon automatique</p>
      {shown.engine && <p className="break-words text-xs">Moteurs utilisés · {shown.engine}</p>}
      <p>Comparez la transcription à l’original. Vérifiez en priorité les chiffres, les signes et les indices.</p>
      {flaggedCount > 0 && <p>
        {flaggedCount} {flaggedCount === 1 ? 'zone à vérifier' : 'zones à vérifier'} dans la transcription.
      </p>}
      {warnings.length > 0 && <ul className="list-disc space-y-0.5 pl-5">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
    </div>}
    {!waiting && shown && page && <div className="flex flex-wrap gap-2">
      {!compact && <button type="button" className="ui-button-secondary" aria-pressed={showReview} onClick={() => setReview(value => !value)}>
        {comparisonLabel}
      </button>}
      {!confirmed && !showReview && blocks.some(block => block.kind === 'EQUATION' && needsRecognitionReview(block)) &&
        <button type="button" className="ui-button-secondary" aria-pressed={showDraftFormulas} onClick={() => setShowDraftFormulas(value => !value)}>
          {showDraftFormulas ? 'Afficher les recadrages à vérifier' : 'Afficher les propositions LaTeX'}
        </button>}
      {detail && detail.pages.length > 1 && <label className="dw-actions">Page
        <select value={page.number} onChange={event => setPageNumber(Number(event.target.value))}>
          {detail.pages.map(item => <option key={item.number} value={item.number}>{item.number}</option>)}
        </select>
      </label>}
      {showReview && <label className="dw-actions">Zoom<input type="range" min={80} max={180} value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>}
    </div>}
    {!compact && !waiting && original && <a className="ui-button-secondary" href={workspaceApi + path + '/source/' + original.ordinal}>Télécharger l’original</a>}
    {!waiting && (page && shown && showReview && !confirmed
      ? <ReviewEditor key={shown.number} id={scan.id} version={shown} page={page} zoom={zoom} scan={!workspace} saved={() => void load()} />
      : shown && <ReadingPane id={scan.id} page={page} blocks={blocks} compareZoom={showReview ? zoom : undefined}
        draft={!confirmed} showDraftFormulas={showDraftFormulas} followLines={compact ? follow : undefined} />)}
    {(error || readError || processError || resultError) && <p role="alert" className="text-red-700 dark:text-red-300">{error || readError || processError || resultError}</p>}
    {!workspace && !waiting && !confirmed && shown && needsReview && !showReview && <label className="flex items-start gap-2">
      <input type="checkbox" className="mt-0.5" checked={reviewedVersion === shown.number} disabled={busy}
        onChange={event => setReviewedVersion(event.target.checked ? shown.number : undefined)} />
      <span>J’ai comparé les passages signalés à l’original.</span>
    </label>}
    {!waiting && (!confirmed || readError) &&
      <div className="flex flex-wrap gap-2">
        {readError && <button className="ui-button-secondary" type="button" disabled={busy} onClick={() => {
          setLoadError('')
          setVersionError('')
          setReload(value => value + 1)
        }}>Réessayer le chargement</button>}
        {!workspace && !confirmed && shown && !showReview && <button className="ui-button-primary" type="button"
          disabled={busy || (needsReview && reviewedVersion !== shown.number)} onClick={() => void act('confirm')}>Valider la transcription</button>}
        {!confirmed && !showReview && detail && detail.latest < 60 && (shown?.kind === 'DRAFT' || (processError && !number)) &&
          <button className="ui-button-secondary" type="button" disabled={busy} onClick={() => void act('rerun')}>Relancer la numérisation</button>}
        {!confirmed && onDiscarded && <button className="ui-button-secondary" type="button" disabled={busy} onClick={() => void act('cancel')}>
          {shown ? 'Refuser le résultat' : 'Abandonner le dépôt'}
        </button>}
      </div>}
    {!compact && validated && (pdf?.state === 'SUCCEEDED'
      ? <a className="ui-button-secondary" download href={workspaceApi + path + '/exports/PDF'}>Télécharger le PDF</a>
      : <button className="ui-button-secondary" type="button" disabled={busy || Boolean(pdf && pending(pdf))} onClick={() => void act('pdf')}>
        {pdf && pending(pdf) ? 'Compilation LaTeX…' : pdf?.state === 'FAILED' ? 'Relancer la compilation PDF' : 'Compiler le PDF'}
      </button>)}
    {!compact && pdf?.state === 'FAILED' && <p role="alert" className="text-red-700 dark:text-red-300">{pdf.error || 'La compilation PDF a échoué.'}</p>}
  </article>
}
