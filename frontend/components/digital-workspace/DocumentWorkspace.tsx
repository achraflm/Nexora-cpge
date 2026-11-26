'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Minus, Plus } from 'lucide-react'
import {
  documentPath, jobLabels, pageImage, pending, versions, workspaceApi, workspaceGet, workspaceWrite, type Detail, type Folder, type Version,
} from '@/lib/digital-workspace'
import { exportFormats, kindLabels } from '../../../shared/digitization/contracts'
import { DocumentReader, SourcePreview } from './DocumentReader'
import { ReviewEditor } from './ReviewEditor'
import { UploadSources } from './UploadSources'

function Metadata({ detail, saved }: { detail: Detail; saved: () => void }) {
  const [folders, setFolders] = useState<Folder[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    workspaceGet<Folder[]>('/folders', controller.signal).then(setFolders, failure => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = { title: form.get('title'), description: form.get('description'), folderId: form.get('folderId') || null }
    setError('')
    setBusy(true)
    try {
      await workspaceWrite(documentPath(detail.id), 'PATCH', data)
      saved()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return <details className="dw-panel">
    <summary>Modifier les détails et le dossier</summary>
    <form className="dw-stack dw-inset" onSubmit={submit}>
      <label className="dw-field">Titre<input name="title" defaultValue={detail.title} maxLength={240} required /></label>
      <label className="dw-field">Description<textarea name="description" defaultValue={detail.description} maxLength={2000} rows={2} /></label>
      <label className="dw-field">Dossier<select key={folders.length} name="folderId" defaultValue={detail.folderId ?? ''}>
        <option value="">Sans dossier</option>
        {detail.folderId && !folders.some(folder => folder.id === detail.folderId) && <option disabled value={detail.folderId}>Dossier actuel</option>}
        {folders.map(folder => <option value={folder.id} key={folder.id}>{folder.name}</option>)}
      </select></label>
      <button className="dw-button" disabled={busy}>Enregistrer les détails</button>
      {error && <p role="alert" className="dw-error">{error}</p>}
    </form>
  </details>
}

export function DocumentWorkspace({ id }: { id: string }) {
  const path = documentPath(id)
  const [detail, setDetail] = useState<Detail>()
  const [version, setVersion] = useState<Version>()
  const [chosen, setChosen] = useState<number>()
  const [pageNumber, setPageNumber] = useState<number>()
  const [mode, setMode] = useState<'original' | 'review' | 'reader'>('review')
  const [zoom, setZoom] = useState(100)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await workspaceGet<Detail>(path, signal)
      if (!signal?.aborted) setDetail(result)
    } catch (failure) {
      if (!signal?.aborted) setError((failure as Error).message)
    }
  }, [path])
  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])
  const hasPending = Boolean(detail?.jobs.some(pending))
  useEffect(() => {
    if (!hasPending) return
    const controller = new AbortController()
    const timer = setInterval(() => { void load(controller.signal) }, 3000)
    return () => { clearInterval(timer); controller.abort() }
  }, [hasPending, load])
  const versionNumber = chosen ?? detail?.latest
  useEffect(() => {
    if (!versionNumber) return
    const controller = new AbortController()
    workspaceGet<Version>(path + '/versions/' + versionNumber, controller.signal).then(setVersion, failure => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [path, versionNumber])

  async function act(endpoint: string, payload: unknown) {
    setBusy(true)
    setError('')
    try {
      await workspaceWrite(path + endpoint, 'POST', payload)
      await load()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!detail) return <main className="dw-shell dw-stack">
    <Link className="dw-back" href="/documents"><ArrowLeft size={16} /> Mes documents</Link>
    {error ? <p role="alert" className="dw-error">{error}</p> : <p role="status">Chargement du document…</p>}
  </main>
  const page = detail.pages.find(source => source.number === pageNumber) ?? detail.pages[0]
  const index = page ? detail.pages.indexOf(page) : -1
  const processing = detail.jobs.find(job => job.kind === 'PROCESS')
  const shown = version?.number === versionNumber ? version : undefined
  const editable = shown?.number === detail.latest
  const layout = mode === 'review' && !editable ? 'reader' : mode
  const sections = detail.kind === 'CONCOURS' && detail.validated && shown?.number === detail.validated
    ? shown?.blocks.filter(block => block.kind === 'PROBLEM') ?? [] : []
  return <main className="dw-shell dw-stack">
    <Link href="/documents" className="dw-back"><ArrowLeft size={17} /> Mes documents</Link>
    <header className="dw-header">
      <div><p>{kindLabels[detail.kind]}</p><h1>{detail.title}</h1>{detail.description && <p>{detail.description}</p>}</div>
      {detail.sourceId && <Link className="dw-button" href={documentPath(detail.sourceId)}>Voir le concours source</Link>}
    </header>
    {detail.kind === 'TD_SUBMISSION' && <p className="dw-note">Votre copie est privée. La transcription ne vérifie pas les résultats mathématiques.</p>}
    <Metadata detail={detail} saved={() => void load()} />
    {error && <p role="alert" className="dw-error">{error}</p>}
    {detail.originals.length ? <section className="dw-panel dw-stack">
      <div className="dw-between">
        <h2>Originaux</h2>
        {processing && <span className="dw-status" role="status">{jobLabels[processing.state]}{processing.stage ? ' · ' + processing.stage : ''}</span>}
      </div>
      <div className="dw-actions">{detail.originals.map(file =>
        <a className="dw-button" key={file.ordinal} download href={workspaceApi + path + '/source/' + file.ordinal}>
          <Download size={16} /> {file.name}
        </a>)}</div>
      {processing && pending(processing) && <button className="dw-button" onClick={() => void act('/processing', { action: 'cancel' })} disabled={busy}>Annuler le traitement</button>}
      {!detail.sourceId && (!processing || !pending(processing)) && (!processing?.recognizer || processing.state !== 'SUCCEEDED') && (
        detail.recognitionProvider ? <div className="dw-stack">
          <button className="dw-button dw-primary" disabled={busy}
            onClick={() => {
              setChosen(undefined)
              void act('/processing', { action: 'start', provider: 'cv' })
            }}>
            Numériser
          </button>
        </div> : <p className="dw-muted">La numérisation locale est indisponible sur le serveur.</p>
      )}
      {processing && ['CANCELLED', 'FAILED'].includes(processing.state) && <div className="dw-stack">
        {processing.error && <p className="dw-error">{processing.error}</p>}
      </div>}
    </section> : <section className="dw-panel dw-stack"><h2>Déposer les pages</h2><UploadSources id={id} onUploaded={() => void load()} /></section>}
    {page && <>
      <div className="dw-panel dw-toolbar" aria-label="Commandes de lecture">
        <div className="dw-actions">
          <button className="dw-button" aria-pressed={layout === 'original'} onClick={() => setMode('original')}>Original</button>
          <button className="dw-button" aria-pressed={layout === 'review'} onClick={() => setMode('review')} disabled={!editable}>Comparer et corriger</button>
          <button className="dw-button" aria-pressed={layout === 'reader'} onClick={() => setMode('reader')} disabled={!shown}>Lire la version</button>
        </div>
        <label className="dw-actions">Version
          <select value={versionNumber ?? ''} onChange={event => setChosen(Number(event.target.value))}>
            {detail.versions.map(item => <option key={item.number} value={item.number}>{item.number} · {versions[item.kind]}</option>)}
          </select>
        </label>
        <div className="dw-actions">
          <button className="dw-button" onClick={() => setPageNumber(detail.pages[index - 1]?.number)} disabled={index === 0} aria-label="Page précédente"><ChevronLeft size={16} /></button>
          <span>Page {page.number}</span>
          <button className="dw-button" onClick={() => setPageNumber(detail.pages[index + 1]?.number)} disabled={index + 1 >= detail.pages.length} aria-label="Page suivante"><ChevronRight size={16} /></button>
          <button className="dw-button" onClick={() => setZoom(zoom - 10)} disabled={zoom <= 80} aria-label="Réduire le zoom"><Minus size={16} /></button>
          <span>{zoom} %</span>
          <button className="dw-button" onClick={() => setZoom(zoom + 10)} disabled={zoom >= 160} aria-label="Agrandir le zoom"><Plus size={16} /></button>
        </div>
      </div>
      <details className="dw-panel">
        <summary>Vignettes des pages sources</summary>
        <div className="dw-thumbs">{detail.pages.map(item => <button className="dw-button" key={item.number} onClick={() => setPageNumber(item.number)} aria-pressed={item.number === page.number}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pageImage(id, item.number) + '?view=thumb'} alt="" loading="lazy" decoding="async" />
          <span>Page {item.number}</span>
        </button>)}</div>
      </details>
      {shown?.kind === 'DRAFT' && <div className="dw-note dw-stack">
        <p>Brouillon automatique · {shown.engine}</p>
        <p>Comparez les équations et l’ordre des lignes avec l’original avant de valider.</p>
        {!!shown.warnings?.length && <ul>{shown.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      </div>}
      {layout === 'original' && <section className="dw-panel"><SourcePreview id={id} page={page} zoom={zoom} /></section>}
      {shown && <>
        {editable && <div hidden={layout !== 'review'}>
          <ReviewEditor key={shown.number} id={id} version={shown} page={page} zoom={zoom} saved={number => {
            setChosen(number)
            void load()
          }} />
        </div>}
        {layout === 'reader' && <DocumentReader id={id} pages={detail.pages} version={shown} page={page} zoom={zoom} setPage={setPageNumber} />}
      </>}
    </>}
    {detail.validated && <section className="dw-panel dw-stack">
      <h2>Exporter la version validée {detail.validated}</h2>
      <div className="dw-actions">{exportFormats.map(format => {
        const job = detail.jobs.find(item => item.kind === format)
        const current = job?.target === detail.validated && job.targetTitle === detail.title
        if (current && job?.state === 'SUCCEEDED') return <a key={format} className="dw-button" download href={workspaceApi + path + '/exports/' + format}>
          <Download size={16} /> {format === 'LATEX' ? 'LaTeX ZIP' : format}
        </a>
        return <button key={format} className="dw-button" disabled={busy || (job && pending(job))} onClick={() => void act('/exports', { format })}>
          {format === 'LATEX' ? 'LaTeX ZIP' : format}{current && job ? ' · ' + jobLabels[job.state] : ''}
        </button>
      })}</div>
      {detail.jobs.filter(job => job.kind !== 'PROCESS' && job.state === 'FAILED' && job.target === detail.validated)
        .map(job => <p key={job.kind} className="dw-error">{job.kind} · {job.error}</p>)}
    </section>}
    {(sections.length > 0 || detail.problems.length > 0) && <section className="dw-panel dw-stack">
      <h2>Problèmes du concours</h2>
      {sections.map(section => <div key={section.id} className="dw-between">
        <span>{section.text}</span>
        <button className="dw-button" disabled={busy} onClick={() => void act('/problems', { blockId: section.id })}>Extraire</button>
      </div>)}
      {detail.problems.map(problem => <Link key={problem.id} className="dw-back" href={documentPath(problem.id)}>{problem.title}</Link>)}
    </section>}
  </main>
}
