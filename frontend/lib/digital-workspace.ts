import { documentKinds, workspaceSubjects, type AcademicContext, type DigitalBlock, type DocumentKind, type ExportFormat } from '../../shared/digitization/contracts'

export const workspaceApi = '/api/digital-workspace'

export type Folder = { id: string; name: string; description: string; archivedAt: string | null }
export type Job = {
  kind: 'PROCESS' | ExportFormat; state: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
  target: number | null; targetTitle: string | null; stage: string | null; error: string | null; attempt: number
  recognizer?: string | null
}
export type DigitalDocument = AcademicContext & {
  id: string; title: string; description: string; folderId: string | null; kind: DocumentKind
  validated: number | null; latest: number; sourceId: string | null; jobs: Job[]
}
export type VersionHeader = { number: number; kind: 'DRAFT' | 'CORRECTED' | 'VALIDATED'; engine: string | null; createdAt: string }
export type Version = VersionHeader & { blocks: DigitalBlock[]; warnings: string[] | null }
export type SourcePage = { number: number; width: number; height: number }
export type Detail = DigitalDocument & {
  recognitionProvider: 'cv' | null
  originals: { ordinal: number; name: string; mime: string; size: number }[]
  pages: SourcePage[]; versions: VersionHeader[]
  problems: { id: string; title: string; sourceBlockId: string | null }[]
}

const workspacePath = (path: string) => workspaceApi + path
export const documentPath = (id: string) => '/documents/' + id
export const pageImage = (id: string, page: number) => workspacePath(documentPath(id) + '/pages/' + page)
export const versions = { DRAFT: 'Brouillon extrait', CORRECTED: 'Version corrigée', VALIDATED: 'Version validée' }
export const jobLabels = {
  QUEUED: 'En attente', RUNNING: 'En cours', SUCCEEDED: 'Terminé', FAILED: 'Échec', CANCELLED: 'Annulé',
}
export const pending = (job: Job) => job.state === 'QUEUED' || job.state === 'RUNNING'

async function responseJson<T>(response: Response): Promise<T> {
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.message || 'La demande a échoué.')
  return result
}

export async function workspaceGet<T>(path: string, signal?: AbortSignal) {
  return responseJson<T>(await fetch(workspacePath(path), { signal, cache: 'no-store' }))
}

export async function workspaceWrite<T>(path: string, method: 'POST' | 'PATCH', data: unknown, signal?: AbortSignal) {
  return responseJson<T>(await fetch(workspacePath(path), {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal,
  }))
}

export async function deleteWorkspaceFolder(id: string) {
  const response = await fetch(workspacePath('/folders/' + encodeURIComponent(id)), { method: 'DELETE' })
  if (!response.ok) await responseJson(response)
}

const scanUploads = new Map<string, Promise<void>>()

export function uploadPochetteScan(id: string, file: File) {
  const body = new FormData()
  body.append('files', file)
  const upload = fetch(workspacePath(documentPath(id) + '/scan'), { method: 'PUT', body, signal: AbortSignal.timeout(60_000) })
    .then(async response => { await responseJson(response) })
    .finally(() => scanUploads.delete(id))
  scanUploads.set(id, upload)
  return upload
}

export async function waitForPochetteScanUpload(id: string) {
  await scanUploads.get(id)?.catch(() => {})
}

export async function discardPochetteScan(id: string) {
  await waitForPochetteScanUpload(id)
  const response = await fetch(workspacePath(documentPath(id) + '/scan'), { method: 'DELETE' })
  if (!response.ok) await responseJson(response)
}

export function uploadSources(id: string, files: readonly File[], progress: (percent: number) => void, signal: AbortSignal) {
  return new Promise<{ job: Job | null }>((resolve, reject) => {
    const request = new XMLHttpRequest()
    const cancel = () => request.abort()
    request.open('PUT', workspacePath(documentPath(id) + '/source'))
    request.timeout = 150_000
    request.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.floor(100 * event.loaded / event.total))
    }
    request.onloadend = () => signal.removeEventListener('abort', cancel)
    request.onload = () => {
      if (request.status === 202) {
        try { resolve({ job: JSON.parse(request.responseText)?.job ?? null }) }
        catch { resolve({ job: null }) }
      } else {
        let message = 'Le dépôt a échoué.'
        try { message = JSON.parse(request.responseText).message || message } catch {}
        reject(new Error(message))
      }
    }
    request.onerror = () => reject(new Error('Le dépôt a été interrompu.'))
    request.ontimeout = () => reject(new Error('Le dépôt a dépassé le délai.'))
    request.onabort = () => reject(new Error('Dépôt annulé.'))
    if (signal.aborted) {
      reject(new Error('Dépôt annulé.'))
      return
    }
    signal.addEventListener('abort', cancel, { once: true })
    const body = new FormData()
    for (const file of files) body.append('files', file)
    request.send(body)
  })
}

export type LaunchContext = AcademicContext & { kind: DocumentKind; title: string }
const refKeys = ['courseRef', 'tdRef', 'concoursRef', 'problemRef'] as const

export function digitizationHref(context: LaunchContext) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(context)) if (value) params.set(key, value)
  return '/documents?' + params
}

export function readLaunchContext(query: Record<string, string | string[] | undefined>): LaunchContext | undefined {
  const read = (key: string, max: number) => typeof query[key] === 'string' && query[key].length <= max && !query[key].includes('\0') ? query[key] : undefined
  const kind = documentKinds.find(value => value === read('kind', 20))
  if (!kind) return undefined
  const level = read('level', 3)
  return {
    kind, title: read('title', 240) ?? '',
    subject: workspaceSubjects.find(value => value === read('subject', 8)),
    level: level === 'SUP' || level === 'SPE' ? level : undefined,
    ...Object.fromEntries(refKeys.map(key => [key, read(key, 500)])),
  }
}
