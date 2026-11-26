'use client'

import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Upload, X } from 'lucide-react'
import { uploadSources } from '@/lib/digital-workspace'
import { inspectUpload, sourceAccept, uploadLimits } from '@/lib/workspace-upload'
import { maxPhotos } from '../../../shared/digitization/contracts'

const sizeFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${sizeFormat.format(Math.ceil(bytes / 1024))} Kio`
  return `${sizeFormat.format(bytes / (1024 * 1024))} Mio`
}

export function UploadSources({ id, onUploaded }: { id: string; onUploaded: () => void }) {
  const [entries, setEntries] = useState<{ key: number; file: File }[]>([])
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const nextKey = useRef(0)
  const active = useRef<AbortController | null>(null)
  const helpId = useId()
  const files = entries.map(entry => entry.file)
  const selection = inspectUpload(files)
  const uploading = progress !== null
  useEffect(() => () => active.current?.abort(), [])

  function addFiles(incoming: FileList) {
    if (active.current || !incoming.length) return
    const added = Array.from(incoming, file => ({ key: nextKey.current++, file }))
    setEntries(current => [...current, ...added])
    setError('')
  }

  function dropFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    addFiles(event.dataTransfer.files)
  }

  function reorder(index: number, step: number) {
    setEntries(current => {
      const next = [...current]
      const [entry] = next.splice(index, 1)
      next.splice(index + step, 0, entry)
      return next
    })
  }

  async function upload(event: FormEvent) {
    event.preventDefault()
    if (active.current || !files.length || selection.error) return
    const controller = new AbortController()
    active.current = controller
    setError('')
    setProgress(0)
    try {
      await uploadSources(id, files, setProgress, controller.signal)
      setEntries([])
      onUploaded()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      active.current = null
      setProgress(null)
    }
  }
  return <form className="dw-stack" onSubmit={upload}>
    <div className="dw-upload-zone" data-dragging={dragging}
      onDragOver={event => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = uploading ? 'none' : 'copy'
        if (!uploading) setDragging(true)
      }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={dropFiles}>
      <Upload size={24} aria-hidden="true" />
      <div>
        <p className="dw-upload-title">Glissez vos fichiers ici</p>
        <p className="dw-muted" id={helpId}>Un PDF ou jusqu’à {maxPhotos} photos JPEG, PNG ou WebP. {uploadLimits}.</p>
      </div>
      <input ref={input} hidden type="file" accept={sourceAccept} multiple disabled={uploading}
        onChange={event => {
          if (event.currentTarget.files) addFiles(event.currentTarget.files)
          event.currentTarget.value = ''
        }} />
      <button type="button" className="dw-button" aria-describedby={helpId} disabled={uploading} onClick={() => input.current?.click()}>
        {files.length ? 'Ajouter des fichiers' : 'Choisir des fichiers'}
      </button>
    </div>
    {files.length > 0 && <section className="dw-stack">
      <div className="dw-between">
        <h3 className="dw-upload-title">Fichiers sélectionnés</h3>
        <p className="dw-muted" role="status">{files.length} {files.length === 1 ? 'fichier' : 'fichiers'} · {fileSize(selection.bytes)}</p>
      </div>
      <ol className="dw-upload-list" aria-label="Ordre de numérisation">
        {entries.map(({ key, file }, index) => <li className="dw-upload-row" key={key}>
          <span className="dw-upload-index" aria-hidden="true">{index + 1}</span>
          <div className="dw-upload-file"><strong>{file.name}</strong><small className="dw-muted">{fileSize(file.size)}</small></div>
          <div className="dw-actions dw-upload-controls">
            <button type="button" className="dw-button" onClick={() => reorder(index, -1)} disabled={!index || uploading} aria-label={`Monter ${file.name}, fichier ${index + 1}`}><ArrowUp size={16} /></button>
            <button type="button" className="dw-button" onClick={() => reorder(index, 1)} disabled={index === files.length - 1 || uploading} aria-label={`Descendre ${file.name}, fichier ${index + 1}`}><ArrowDown size={16} /></button>
            <button type="button" className="dw-button" disabled={uploading}
              onClick={() => { setEntries(current => current.filter(entry => entry.key !== key)); setError('') }}
              aria-label={`Retirer ${file.name}, fichier ${index + 1}`}><X size={16} /></button>
          </div>
        </li>)}
      </ol>
    </section>}
    {selection.error && <p role="alert" className="dw-error">{selection.error}</p>}
    {progress !== null && <label className="dw-field">
      <span role="status">{progress === 100 ? 'Enregistrement de l’original…' : `Envoi à ${progress} %`}</span>
      <progress value={progress} max={100} />
    </label>}
    <div className="dw-actions">
      <button className="dw-button dw-primary" disabled={!files.length || uploading || Boolean(selection.error)}><Upload size={16} aria-hidden="true" /> Déposer les originaux</button>
      {progress !== null && <button type="button" className="dw-button" onClick={() => active.current?.abort()}>Annuler l’envoi</button>}
    </div>
    {error && <p role="alert" className="dw-error">{error}</p>}
  </form>
}
