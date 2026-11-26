'use client'

import Link from 'next/link'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, FileText, FolderOpen, Plus, ScanText } from 'lucide-react'
import {
  deleteWorkspaceFolder, documentPath, jobLabels, workspaceGet, workspaceWrite, type DigitalDocument, type Folder, type LaunchContext,
} from '@/lib/digital-workspace'
import {
  documentKinds, folderSuggestion, kindLabels, subjectLabels, workspaceSubjects, type AcademicContext, type DocumentKind,
} from '../../../shared/digitization/contracts'

function FolderForm({ folder, suggestion, close, saved }: {
  folder?: Folder; suggestion: string; close: () => void; saved: () => void
}) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = { name: form.get('name'), description: form.get('description') }
    setSaving(true)
    try {
      await workspaceWrite(folder ? '/folders/' + folder.id : '/folders', folder ? 'PATCH' : 'POST', payload)
      saved()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setSaving(false)
    }
  }
  return <form className="dw-panel dw-stack" onSubmit={submit}>
    <h2>{folder ? 'Modifier le dossier' : 'Nouveau dossier'}</h2>
    <label className="dw-field">Nom<input name="name" defaultValue={folder?.name ?? suggestion} maxLength={120} required /></label>
    <label className="dw-field">Description<textarea name="description" defaultValue={folder?.description} maxLength={2000} rows={2} /></label>
    <div className="dw-actions">
      <button className="dw-button dw-primary" disabled={saving}>Enregistrer</button>
      <button className="dw-button" type="button" onClick={close}>Fermer</button>
    </div>
    {error && <p role="alert" className="dw-error">{error}</p>}
  </form>
}

function NewDocument({ context, folders, close }: { context?: LaunchContext; folders: Folder[]; close: () => void }) {
  const router = useRouter()
  const [kind, setKind] = useState<DocumentKind>(context?.kind ?? 'COURSE')
  const [name, setName] = useState(context?.title ?? '')
  const [subject, setSubject] = useState<AcademicContext['subject'] | ''>(context?.subject ?? '')
  const [folder, setFolder] = useState('')
  const [createdFolder, setCreatedFolder] = useState<string>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const suggestion = folderSuggestion(kind, name, subject || undefined)
  const fields = useId()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    setSaving(true)
    try {
      let folderId: string | null = folder || null
      if (folder === 'new') {
        const id = createdFolder ?? (await workspaceWrite<Folder>('/folders', 'POST', {
          name: data.get('folderName'), description: data.get('folderDescription'),
        })).id
        setCreatedFolder(id)
        folderId = id
      }
      const refs = Object.fromEntries(['courseRef', 'tdRef', 'concoursRef', 'problemRef'].map(key => [key, data.get(key) || null]))
      const document = await workspaceWrite<DigitalDocument>('/documents', 'POST', {
        kind, title: name, description: data.get('description'), subject: subject || null,
        level: data.get('level') || null, folderId, ...refs,
      })
      router.push(documentPath(document.id))
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setSaving(false)
    }
  }
  return <form className="dw-panel dw-stack" onSubmit={submit}>
    <h2>Nouveau document</h2>
    <div className="dw-fields">
      <label className="dw-field">Type<select value={kind} onChange={event => setKind(event.target.value as DocumentKind)}>
        {documentKinds.map(type => <option value={type} key={type}>{kindLabels[type]}</option>)}
      </select></label>
      <label className="dw-field">Titre<input value={name} onChange={event => setName(event.target.value)} maxLength={240} required /></label>
      <label className="dw-field">Matière<select value={subject} onChange={event => setSubject(event.target.value as typeof subject)}>
        <option value="">Non précisée</option>
        {workspaceSubjects.map(code => <option value={code} key={code}>{subjectLabels[code]}</option>)}
      </select></label>
      <label className="dw-field">Niveau<select name="level" defaultValue={context?.level ?? ''}><option value="">Non précisé</option><option>SUP</option><option>SPE</option></select></label>
    </div>
    <label className="dw-field">Description<textarea name="description" maxLength={2000} rows={2} /></label>
    <details>
      <summary>Associations académiques</summary>
      <div className="dw-fields">
        {([['courseRef', 'Cours ou chapitre'], ['tdRef', 'TD'], ['concoursRef', 'Session et épreuve'], ['problemRef', 'Problème']] as const).map(([key, label]) =>
          <label key={key} className="dw-field" htmlFor={fields + key}>{label}
            <input id={fields + key} name={key} defaultValue={context?.[key] ?? ''} maxLength={500} />
          </label>)}
      </div>
    </details>
    <label className="dw-field">Dossier<select value={folder} onChange={event => { setFolder(event.target.value); setCreatedFolder(undefined) }}>
      <option value="">Sans dossier</option><option value="new">Créer un dossier</option>
      {folders.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {folder === 'new' && <>
      <label className="dw-field">Nom du dossier<input name="folderName" placeholder={suggestion} defaultValue={suggestion} maxLength={120} required disabled={Boolean(createdFolder)} /></label>
      <label className="dw-field">Description du dossier<textarea name="folderDescription" rows={2} maxLength={2000} disabled={Boolean(createdFolder)} /></label>
    </>}
    <div className="dw-actions">
      <button className="dw-button dw-primary" disabled={saving}>Continuer vers le dépôt</button>
      <button type="button" className="dw-button" onClick={close}>Fermer</button>
    </div>
    {error && <p role="alert" className="dw-error">{error}</p>}
  </form>
}

export function WorkspaceDashboard({ context }: { context?: LaunchContext }) {
  const [creating, setCreating] = useState(Boolean(context))
  const [editing, setEditing] = useState<Folder | 'new' | null>(null)
  const [folders, setFolders] = useState<Folder[]>([])
  const [documents, setDocuments] = useState<DigitalDocument[]>([])
  const [archive, setArchive] = useState(false)
  const [folderId, setFolderId] = useState('')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [subject, setSubject] = useState('')
  const [reference, setReference] = useState('')
  const [referenceType, setReferenceType] = useState('courseRef')
  const [reload, setReload] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const refresh = () => setReload(value => value + 1)
  useEffect(() => {
    const controller = new AbortController()
    workspaceGet<Folder[]>('/folders?archived=' + archive, controller.signal).then(setFolders, failure => {
      if (!controller.signal.aborted) setError(failure.message)
    })
    return () => controller.abort()
  }, [archive, reload])
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ archived: String(archive) })
      for (const [key, value] of Object.entries({ q: query, kind: type, subject, folderId, [referenceType]: reference })) {
        if (value.trim()) params.set(key, value.trim())
      }
      setLoading(true)
      workspaceGet<DigitalDocument[]>('/documents?' + params, controller.signal).then(result => {
        setDocuments(result)
        setLoading(false)
      }, failure => {
        if (!controller.signal.aborted) { setError(failure.message); setLoading(false) }
      })
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [archive, folderId, query, type, subject, reference, referenceType, reload])

  async function archiveFolder(folder: Folder) {
    try {
      await workspaceWrite('/folders/' + folder.id, 'PATCH', { archived: !folder.archivedAt })
      if (folderId === folder.id) setFolderId('')
      refresh()
    } catch (failure) { setError((failure as Error).message) }
  }

  async function deleteFolder(folder: Folder) {
    if (!window.confirm(`Supprimer « ${folder.name} » ? Ses documents seront déplacés dans « Sans dossier ».`)) return
    setError('')
    try {
      await deleteWorkspaceFolder(folder.id)
      if (folderId === folder.id) setFolderId('')
      if (editing && editing !== 'new' && editing.id === folder.id) setEditing(null)
      refresh()
    } catch (failure) {
      setError((failure as Error).message)
    }
  }
  return <main className="dw-shell dw-stack">
    <Link href="/" className="dw-back"><ArrowLeft size={17} /> Tableau de bord</Link>
    <header className="dw-header">
      <div><h1>Espace de numérisation</h1><p>Classez vos originaux, relisez la transcription et conservez votre version validée.</p></div>
      <div className="dw-actions">
        <button className="dw-button" onClick={() => setEditing('new')}><Plus size={16} /> Dossier</button>
        <button className="dw-button dw-primary" onClick={() => { setCreating(true); setArchive(false) }}><ScanText size={17} /> Numériser</button>
      </div>
    </header>
    {creating && <NewDocument context={context} folders={archive ? [] : folders} close={() => setCreating(false)} />}
    {editing && <FolderForm key={editing === 'new' ? editing : editing.id} folder={editing === 'new' ? undefined : editing}
      suggestion={context ? folderSuggestion(context.kind, context.title, context.subject) : ''}
      close={() => setEditing(null)} saved={() => { setEditing(null); refresh() }} />}
    {error && <p role="alert" className="dw-error">{error}</p>}
    <div className="dw-dashboard">
      <aside className="dw-panel dw-stack">
        <div className="dw-between"><h2>Dossiers</h2><button className="dw-button" aria-pressed={archive} onClick={() => { setArchive(!archive); setFolderId('') }}>{archive ? 'Actifs' : 'Archives'}</button></div>
        <button className="dw-button" aria-pressed={!folderId} onClick={() => setFolderId('')}>Tous les documents</button>
        {folders.map(folder => <div className="dw-folder" key={folder.id}>
          <button className="dw-folder-title" type="button" aria-pressed={folderId === folder.id} onClick={() => setFolderId(folder.id)}>
            <FolderOpen size={17} aria-hidden="true" /> {folder.name}
          </button>
          {folder.description && <p>{folder.description}</p>}
          <div className="dw-actions">
            <button className="dw-link" onClick={() => setEditing(folder)}>Modifier</button>
            <button className="dw-link" onClick={() => void archiveFolder(folder)}>{folder.archivedAt ? 'Restaurer' : 'Archiver'}</button>
            <button className="dw-link" onClick={() => void deleteFolder(folder)}>Supprimer</button>
          </div>
        </div>)}
      </aside>
      <section className="dw-panel dw-stack" aria-label="Documents">
        <div className="dw-fields">
          <label className="dw-field">Recherche<input type="search" value={query} maxLength={160} onChange={event => setQuery(event.target.value)} /></label>
          <label className="dw-field">Type<select value={type} onChange={event => setType(event.target.value)}>
            <option value="">Tous</option>{documentKinds.map(kind => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}
          </select></label>
          <label className="dw-field">Matière<select value={subject} onChange={event => setSubject(event.target.value)}>
            <option value="">Toutes</option>{workspaceSubjects.map(code => <option key={code} value={code}>{subjectLabels[code]}</option>)}
          </select></label>
        </div>
        <details><summary>Filtrer par référence académique</summary><div className="dw-fields">
          <label className="dw-field">Association<select value={referenceType} onChange={event => setReferenceType(event.target.value)}>
            <option value="courseRef">Cours ou chapitre</option><option value="tdRef">TD</option><option value="concoursRef">Concours</option><option value="problemRef">Problème</option>
          </select></label>
          <label className="dw-field">Référence<input value={reference} maxLength={500} onChange={event => setReference(event.target.value)} /></label>
        </div></details>
        <div aria-busy={loading}>
          {documents.map(document => <Link key={document.id} href={documentPath(document.id)} className="dw-entry">
            <FileText size={19} aria-hidden="true" />
            <span><strong>{document.title}</strong><small>{kindLabels[document.kind]}{document.subject ? ' · ' + subjectLabels[document.subject] : ''}</small></span>
            <span className="dw-status">{document.validated ? 'Validé' : document.latest ? 'À relire' : document.jobs[0] ? jobLabels[document.jobs[0].state] : 'À déposer'}</span>
          </Link>)}
          {!loading && !documents.length && <p className="dw-muted">Aucun document pour ces filtres.</p>}
          {loading && !documents.length && <p role="status">Chargement…</p>}
        </div>
      </section>
    </div>
  </main>
}
