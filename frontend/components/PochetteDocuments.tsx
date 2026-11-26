'use client'

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUp, Download, ExternalLink, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { useSessionUser } from './SessionProvider'
import { NoteInline, NoteMarkdownContent, NoteMarkdownEditor } from './NoteMarkdownEditor'
import { StudyWorkRender } from './StudyWorkRender'
import { ImageSourcePicker } from './ImageSourcePicker'
import { PochetteScan } from './PochetteScan'
import { compileStudyWork, isCompleteStudyWork } from '@/lib/study-work-latex'
import { loadPochetteAttachments, removePochetteScan, savePochetteAttachment, type PochetteAttachment, type PochetteScan as Scan } from '@/lib/pochette-storage'
import { discardPochetteScan, documentPath, uploadPochetteScan, uploadSources, workspaceGet, workspaceWrite, type Detail, type DigitalDocument } from '@/lib/digital-workspace'
import { initialSheetBlocks, insertSheetBlock, moveSheetBlock, type MarkdownBlock, type SheetBlock } from '@/lib/pochette-flow'
import { downloadPochettePdf } from '@/lib/pochette-pdf'
import { sheetMarkdown } from '../../backend/document-processor/pochette-markdown.mjs'
import './pochette-sheet.css'

type Resource = { id: string; name: string; url?: string }
type Sheet = { id: string; title: string; blocks?: SheetBlock[]; contentMarkdown?: string; latexFormulas?: string[]; attachedPdfs: Resource[] }
type AttachmentRecord = PochetteAttachment | Scan
const end = 'end-of-sheet'
const resourceKey = (id: string) => 'resource-' + id

function Note({ block, editing, edit, cancel, save, tools }: {
  block: MarkdownBlock; editing: boolean; edit: () => void; cancel: () => void; save: (value: string) => void; tools: ReactNode
}) {
  const lines = sheetMarkdown(block.markdown)
  const title = lines[0]?.kind === 'heading' ? lines.shift()?.value : undefined
  return <article className="sheet-card">
    <header className="sheet-card-header">
      <h3 className="sheet-block-title">{title ? <NoteInline value={title} /> : 'Note'}</h3>
      <div className="sheet-tools">
        {!editing && <button type="button" className="sheet-icon" aria-label="Modifier la note" title="Modifier la note" onClick={edit}><Pencil size={16} /></button>}
        {tools}
      </div>
    </header>
    {editing ? <NoteMarkdownEditor initialValue={block.markdown} save={save} cancel={cancel} /> : <div className="sheet-prose" onClick={event => {
      if (!(event.target as HTMLElement).closest('button') && window.getSelection()?.isCollapsed) edit()
    }}>
      {!block.markdown.trim() && <button type="button" className="sheet-button" onClick={edit}>Écrire une note</button>}
      <NoteMarkdownContent lines={lines} />
    </div>}
  </article>
}

function OriginalAttachment({ record, busy, read, save, tools }: {
  record: PochetteAttachment; busy: boolean; read: () => void; save: (latex: string) => Promise<boolean>; tools: ReactNode
}) {
  const [url, setUrl] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const rendering = draft !== null ? compileStudyWork(draft) : undefined
  useEffect(() => {
    const object = URL.createObjectURL(record.file)
    setUrl(object)
    return () => URL.revokeObjectURL(object)
  }, [record.file])
  return <article className="sheet-card">
    <header className="sheet-card-header"><h3 className="sheet-block-title">{record.file.name}</h3>
      <div className="sheet-tools">
        {record.kind === 'image' && draft === null && <button type="button" className="sheet-icon" disabled={busy}
          aria-label="Modifier le LaTeX" title="Modifier le LaTeX" onClick={() => setDraft(record.transcription?.latex ?? '')}><Pencil size={16} /></button>}
        {url && <a className="sheet-icon" href={url} download={record.file.name} title="Télécharger l’original" aria-label="Télécharger l’original"><Download size={16} /></a>}
        {url && record.kind === 'pdf' && <a className="sheet-icon" href={url} target="_blank" rel="noopener" title="Ouvrir le PDF original" aria-label="Ouvrir le PDF original"><ExternalLink size={16} /></a>}
        {tools}
      </div>
    </header>
    {draft === null && record.transcription && <StudyWorkRender rendering={compileStudyWork(record.transcription.latex)} />}
    {draft !== null && rendering && <form className="sheet-editor" onSubmit={async event => {
      event.preventDefault()
      if (isCompleteStudyWork(draft, 'ok', rendering) && await save(draft.trim())) setDraft(null)
    }}>
      <textarea aria-label="Code LaTeX" autoFocus rows={6} spellCheck={false} maxLength={32000}
        value={draft} onChange={event => setDraft(event.target.value)} />
      <StudyWorkRender rendering={rendering} />
      <div className="sheet-tools">
        <button className="sheet-button sheet-primary" disabled={!isCompleteStudyWork(draft, 'ok', rendering)}>Enregistrer la transcription</button>
        <button className="sheet-button" type="button" onClick={() => setDraft(null)}>Annuler</button>
      </div>
    </form>}
    <div className="sheet-tools">
      <button className="sheet-button" type="button" disabled={busy} onClick={read}>{busy ? 'Préparation…' : 'Numériser'}</button>
      {record.kind === 'image' && <button type="button" className="sheet-button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>Voir l’image</button>}
    </div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {expanded && url && <img src={url} alt="Image originale" className="max-h-72 max-w-full object-contain" />}
  </article>
}

export function PochetteDocuments({ page, folderTitle, onTitle, onBlocks, children }: {
  page: Sheet; folderTitle: string; onTitle: (title: string) => void; onBlocks: (blocks: SheetBlock[], resourceId?: string) => void; children: ReactNode
}) {
  const { id: userId } = useSessionUser()
  const [records, setRecords] = useState<AttachmentRecord[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<string>()
  const [importAt, setImportAt] = useState<string>()
  const [busy, setBusy] = useState<string>()
  const pdfPicker = useRef<HTMLInputElement>(null)
  const operation = useRef(false)
  const cancel = useRef(new AbortController())
  const legacy = new Map(page.attachedPdfs.map(resource => [resourceKey(resource.id), resource]))
  const byId = new Map(records.map(record => [record.id, record]))
  const blocks = initialSheetBlocks(page, [...byId.keys(), ...legacy.keys()])
  const latest = useRef(blocks)
  latest.current = blocks

  useEffect(() => {
    const controller = new AbortController()
    cancel.current = controller
    loadPochetteAttachments(userId, page.id).then(items => {
      if (!controller.signal.aborted) { setRecords(items); setReady(true) }
    }).catch(() => { if (!controller.signal.aborted) setError('Le stockage de cette fiche est indisponible.') })
    return () => controller.abort()
  }, [userId, page.id])

  function write(blocks: SheetBlock[], resourceId?: string) {
    latest.current = blocks
    onBlocks(blocks, resourceId)
  }

  function addNote(after?: string) {
    const id = crypto.randomUUID()
    write(insertSheetBlock(latest.current, { id, kind: 'markdown', markdown: '' }, after))
    setEditing(id)
    setImportAt(undefined)
  }

  async function importFile(file: File, kind: 'pdf' | 'scan') {
    if (operation.current) return
    operation.current = true
    const id = crypto.randomUUID()
    const after = importAt === end ? undefined : importAt
    setBusy(id); setError('')
    try {
      if (kind === 'pdf' && (file.size > 16 * 1024 * 1024 || !(await file.slice(0, 8).text()).startsWith('%PDF-'))) {
        throw new Error('Choisissez un PDF valide de 16 Mo maximum.')
      }
      const attachment: AttachmentRecord = kind === 'pdf'
        ? { id, userId, pageId: page.id, file: new File([file], file.name, { type: 'application/pdf' }), kind }
        : { id, userId, pageId: page.id, name: file.name, kind }
      await savePochetteAttachment(attachment)
      if (cancel.current.signal.aborted) return
      write(insertSheetBlock(latest.current, { id, kind: 'document' }, after))
      setRecords(current => [...current, attachment])
      setImportAt(undefined)
      if (kind === 'scan') await uploadPochetteScan(id, file)
    } catch (failure) {
      if (!cancel.current.signal.aborted) setError((failure as Error).message)
    } finally {
      operation.current = false
      if (!cancel.current.signal.aborted) setBusy(undefined)
    }
  }

  async function updateRecord(attachment: AttachmentRecord) {
    await savePochetteAttachment(attachment)
    if (!cancel.current.signal.aborted) setRecords(current => current.map(item => item.id === attachment.id ? attachment : item))
  }

  async function digitize(attachment: PochetteAttachment) {
    if (operation.current) return
    operation.current = true
    const signal = cancel.current.signal
    setBusy(attachment.id); setError('')
    try {
      let id = attachment.workspaceDocumentId
      if (!id) {
        const doc = await workspaceWrite<DigitalDocument>('/documents', 'POST', {
          kind: 'COURSE', title: attachment.file.name.trim().slice(0, 240) || 'Document de pochette',
          description: ('Importé depuis « ' + folderTitle + ' ».').slice(0, 2000),
        }, signal)
        id = doc.id
        await updateRecord({ ...attachment, workspaceDocumentId: id, workspaceSourcePending: true })
      }
      const path = documentPath(id)
      const detail = await workspaceGet<Detail>(path, signal)
      if (!detail.originals.length) await uploadSources(id, [attachment.file], () => {}, signal)
      if (!detail.latest && !detail.jobs.some(job => job.kind === 'PROCESS' && ['QUEUED', 'RUNNING'].includes(job.state))) {
        await workspaceWrite(path + '/processing', 'POST', { action: 'start', provider: 'cv' }, signal)
      }
      await updateRecord({ ...attachment, workspaceDocumentId: id, workspaceSourcePending: false })
    } catch (failure) {
      if (!signal.aborted) setError((failure as Error).message)
    } finally {
      operation.current = false
      if (!signal.aborted) setBusy(undefined)
    }
  }

  async function remove(block: SheetBlock, discard = false) {
    if (operation.current && !discard) return
    try {
      const record = byId.get(block.id)
      if (record?.kind === 'scan' && !record.confirmed && !discard) await discardPochetteScan(record.id)
      if (record) await removePochetteScan(record.id)
      write(latest.current.filter(item => item.id !== block.id), legacy.get(block.id)?.id)
      if (record) setRecords(current => current.filter(item => item.id !== record.id))
      if (editing === block.id) setEditing(undefined)
    } catch (failure) {
      setError((failure as Error).message || 'Le bloc n’a pas pu être retiré.')
    }
  }

  async function exportPdf() {
    if (operation.current || !blocks.length) return
    operation.current = true
    setBusy('pdf'); setError('')
    try { await downloadPochettePdf(page.title, blocks, byId, legacy, cancel.current.signal) }
    catch (failure) { if (!cancel.current.signal.aborted) setError((failure as Error).message) }
    finally { operation.current = false; if (!cancel.current.signal.aborted) setBusy(undefined) }
  }

  function insertion(after?: string, bottom = false) {
    const key = after ?? end
    return <div className={'sheet-insertion' + (bottom ? ' sheet-insertion-end' : '') + (importAt === key ? ' sheet-insertion-open' : '')}>
      <div className="sheet-insertion-actions">
        <button type="button" className="sheet-button" disabled={!ready || Boolean(busy)} onClick={() => addNote(after)}><Plus size={15} /> Ajouter une note</button>
        <button type="button" className="sheet-button" disabled={!ready || Boolean(busy)} aria-expanded={importAt === key}
          onClick={() => setImportAt(value => value === key ? undefined : key)}><Plus size={15} /> Importer un document</button>
      </div>
      {importAt === key && <div className="sheet-import">
        <ImageSourcePicker disabled={Boolean(busy)} onSelect={file => void importFile(file, 'scan')} onError={setError}>
          <input ref={pdfPicker} type="file" accept=".pdf,application/pdf" hidden onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void importFile(file, 'pdf')
          }} />
          <button type="button" className="ui-button-secondary" disabled={Boolean(busy)} onClick={() => pdfPicker.current?.click()}>Choisir un PDF</button>
        </ImageSourcePicker>
      </div>}
    </div>
  }

  return <>
    <header className="sheet-header">
      <textarea className="sheet-title" rows={1} aria-label="Titre de la fiche" placeholder="Titre de la fiche"
        value={page.title} onChange={event => onTitle(event.target.value.replace(/[\r\n]+/g, ' '))}
        onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur() } }} />
      <button type="button" className="sheet-button sheet-primary" disabled={!ready || !blocks.length || Boolean(busy) || Boolean(editing)} onClick={() => void exportPdf()}>
        <Download size={17} />{busy === 'pdf' ? 'Préparation du PDF…' : 'Télécharger le PDF'}
      </button>
    </header>
    {children}
    {error && <p role="alert" className="sheet-error">{error}</p>}
    {!ready && !error && <p role="status">Chargement de la fiche…</p>}
    {ready && <div id="pochette-documents" className="sheet-flow" aria-label="Contenu de la fiche">
      {blocks.map((block, index) => {
        const tools = <>
          <button type="button" className="sheet-icon" aria-label="Monter le bloc" title="Monter le bloc" disabled={index === 0 || Boolean(busy)} onClick={() => write(moveSheetBlock(latest.current, block.id, -1))}><ArrowUp size={16} /></button>
          <button type="button" className="sheet-icon" aria-label="Descendre le bloc" title="Descendre le bloc" disabled={index === blocks.length - 1 || Boolean(busy)} onClick={() => write(moveSheetBlock(latest.current, block.id, 1))}><ArrowDown size={16} /></button>
          <button type="button" className="sheet-icon sheet-delete" aria-label="Supprimer le bloc" title="Supprimer le bloc" disabled={Boolean(busy)} onClick={() => {
            if (window.confirm('Retirer ce bloc de la fiche ?')) void remove(block)
          }}><Trash2 size={16} /></button>
        </>
        const record = byId.get(block.id), resource = legacy.get(block.id)
        const workspace = record && record.kind !== 'scan' && !record.workspaceSourcePending ? record.workspaceDocumentId : undefined
        return <Fragment key={block.id}>
          {block.kind === 'markdown'
            ? <Note key={block.id + (editing === block.id ? '-editing' : '')} block={block} tools={tools} editing={editing === block.id}
              edit={() => setEditing(block.id)} cancel={() => setEditing(undefined)}
              save={markdown => { write(latest.current.map(item => item.id === block.id ? { ...block, markdown } : item)); setEditing(undefined) }} />
            : record?.kind === 'scan'
              ? <PochetteScan scan={record} compact headerActions={tools} uploading={busy === record.id}
                onConfirmed={item => updateRecord({ ...item, confirmed: true })} onDiscarded={() => remove(block, true)} />
              : workspace && record
                ? <PochetteScan scan={{ id: workspace, name: record.file.name }} compact workspace headerActions={tools} />
                : record
                  ? <OriginalAttachment record={record} busy={busy === record.id} tools={tools} read={() => void digitize(record)} save={async latex => {
                    try { await updateRecord({ ...record, transcription: { latex, status: 'ok' } }); return true }
                    catch { setError('Impossible d’enregistrer la transcription dans cette fiche.'); return false }
                  }} />
                  : <article className="sheet-card"><header className="sheet-card-header">
                    <h3 className="sheet-block-title"><FileText size={16} /> {resource?.name ?? 'Document indisponible'}</h3>
                    <div className="sheet-tools">
                      {resource?.url && <Link href={resource.url} className="sheet-icon" aria-label="Ouvrir la ressource" title="Ouvrir la ressource"><ExternalLink size={16} /></Link>}
                      {tools}
                    </div>
                  </header></article>}
          {index < blocks.length - 1 && insertion(block.id)}
        </Fragment>
      })}
      {insertion(undefined, true)}
    </div>}
  </>
}
