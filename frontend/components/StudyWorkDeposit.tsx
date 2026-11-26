'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import Link from 'next/link'
import { uploadPochetteScan } from '@/lib/digital-workspace'
import { workFolderUrl, type StudyWorkDepositContext } from '@/lib/study-work'
import { ImageSourcePicker } from './ImageSourcePicker'
import { PochetteScan } from './PochetteScan'
import { useSessionUser } from './SessionProvider'

type Draft = { id: string; name: string; confirmed?: boolean }
const label = 'Déposer mon travail'

export function StudyWorkDeposit({ kind, resourceId, title, correction }: StudyWorkDepositContext) {
  const dialog = useRef<HTMLDialogElement>(null)
  const uploading = useRef(false)
  const heading = useId()
  const { id: userId } = useSessionUser()
  const key = `nexora:study-work:${userId}:${kind}:${resourceId}`
  const work = { kind, resourceId, title: title.trim().slice(0, 240), correction }
  const [opened, setOpened] = useState(false)
  const [draft, setDraft] = useState<Draft>()
  const [isUploading, setIsUploading] = useState(false)
  const [deposited, setDeposited] = useState(false)
  const [error, setError] = useState('')
  const closeLocked = opened && (isUploading || Boolean(draft && !draft.confirmed))

  useEffect(() => {
    if (!closeLocked) return
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeLeaving)
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving)
  }, [closeLocked])

  function open() {
    if (!draft) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null
        if (saved?.id && saved.name) setDraft(saved)
      } catch { /* The dialog also works without session storage. */ }
    }
    dialog.current?.showModal()
    setOpened(true)
  }

  async function deposit(file: File) {
    if (uploading.current || (draft && !draft.confirmed)) return
    uploading.current = true
    const scan = { id: crypto.randomUUID(), name: file.name }
    setDraft(scan)
    setIsUploading(true)
    setError('')
    try { sessionStorage.setItem(key, JSON.stringify(scan)) } catch { /* Keep the in-memory draft. */ }
    try {
      await uploadPochetteScan(scan.id, file)
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setIsUploading(false)
      uploading.current = false
    }
  }

  const confirmed = useCallback(async (scan: Draft) => {
    setDraft({ ...scan, confirmed: true })
    setDeposited(true)
    setError('')
    try { sessionStorage.removeItem(key) } catch { /* The server already confirmed the deposit. */ }
  }, [key])

  const discarded = useCallback(async () => {
    setDraft(undefined)
    setError('')
    try { sessionStorage.removeItem(key) } catch { /* The server already removed the draft. */ }
  }, [key])

  return <>
    <button type="button" onClick={open} className="ui-button-secondary shrink-0">
      <Camera size={16} aria-hidden="true" />{label}
    </button>
    <dialog ref={dialog} onClose={() => setOpened(false)} aria-labelledby={heading}
      closedby={closeLocked ? 'none' : 'closerequest'}
      onCancel={event => { if (closeLocked) event.preventDefault() }}
      className={'fixed inset-0 m-auto max-h-[90dvh] max-w-none overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/60 dark:border-white/15 dark:bg-slate-950 dark:text-slate-100 ' +
        (draft ? 'w-[min(94vw,72rem)]' : 'w-[min(94vw,48rem)]')}>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5 dark:border-white/15 dark:bg-slate-950">
        <div><h2 id={heading} className="text-lg font-bold">{label}</h2><p className="text-sm">{work.title}</p></div>
        {!closeLocked && <button type="button" aria-label="Fermer le dépôt" onClick={() => dialog.current?.close()} className="rounded-lg border p-2"><X size={18} /></button>}
      </div>
      {opened && <div className="space-y-4 p-5">
        {(!draft || draft.confirmed) && <ImageSourcePicker onSelect={file => void deposit(file)} onError={setError} />}
        {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
        {draft && <PochetteScan key={draft.id} scan={draft} uploading={isUploading} work={work}
          onConfirmed={confirmed} onDiscarded={discarded} />}
        {deposited && !closeLocked && <Link href={workFolderUrl(work)} className="ui-button-secondary" onClick={() => dialog.current?.close()}>
          Ouvrir ma pochette
        </Link>}
      </div>}
    </dialog>
  </>
}
