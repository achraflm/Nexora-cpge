import type { DigitalBlock } from '../../shared/digitization/contracts'
import { documentPath, pageImage, workspaceApi, workspaceGet, type Detail, type Version } from './digital-workspace'
import type { SheetBlock } from './pochette-flow'
import type { PochetteAttachment, PochetteScan } from './pochette-storage'

type Resource = { name: string; url?: string }
type PdfEntry =
  | { kind: 'markdown'; markdown: string }
  | { kind: 'pdf' | 'image'; name: string; data: string }
  | { kind: 'regions'; name: string; blocks: DigitalBlock[]; pages: { number: number; data: string }[] }

export async function downloadPochettePdf(title: string, blocks: SheetBlock[],
  attachments: ReadonlyMap<string, PochetteAttachment | PochetteScan>, resources: ReadonlyMap<string, Resource>,
  signal: AbortSignal) {
  let totalBytes = 0
  async function encoded(blob: Blob) {
    totalBytes += Math.ceil(blob.size / 3) * 4
    if (totalBytes > 23 * 1024 * 1024) throw new Error('La fiche est trop volumineuse pour un seul PDF.')
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('Un document de la fiche ne peut pas être lu.'))
      reader.onload = () => resolve(String(reader.result).split(',')[1])
      reader.readAsDataURL(blob)
    })
  }
  async function read(url: string) {
    const response = await fetch(url, { signal, cache: 'no-store' })
    if (!response.ok) throw new Error('Un document de la fiche est indisponible.')
    return response.blob()
  }
  function name(label: string) { return label.trim().slice(0, 240) || 'Document' }

  const entries: PdfEntry[] = []
  for (const block of blocks) {
    signal.throwIfAborted()
    if (block.kind === 'markdown') { entries.push({ kind: 'markdown', markdown: block.markdown }); continue }
    const item = attachments.get(block.id)
    if (item) {
      const label = name(item.kind === 'scan' ? item.name : item.file.name)
      const id = item.kind === 'scan' ? item.id : item.workspaceSourcePending ? undefined : item.workspaceDocumentId
      if (id) {
        const path = documentPath(id)
        const detail = await workspaceGet<Detail>(path, signal)
        const number = detail.validated ?? detail.latest
        if (number) {
          const version = await workspaceGet<Version>(path + '/versions/' + number, signal)
          const pages = []
          for (const page of new Set(version.blocks.filter(block => block.kind === 'FIGURE').map(block => block.page))) {
            pages.push({ number: page, data: await encoded(await read(pageImage(id, page))) })
          }
          entries.push({ kind: 'regions', name: label, blocks: version.blocks, pages })
          continue
        }
        if (item.kind === 'scan') {
          const source = detail.originals[0]
          if (!source) throw new Error('Attendez la fin du dépôt de « ' + label + ' ».')
          entries.push({ kind: 'image', name: label, data: await encoded(await read(workspaceApi + path + '/source/' + source.ordinal)) })
          continue
        }
      }
      if (item.kind !== 'scan') {
        if (item.transcription?.latex) entries.push({ kind: 'markdown', markdown: '## ' + label + '\n\n' + item.transcription.latex })
        else entries.push({ kind: item.kind, name: label, data: await encoded(item.file) })
      }
      continue
    }
    const resource = resources.get(block.id)
    if (!resource) throw new Error('Une pièce de la fiche est indisponible. Rechargez la fiche ou retirez ce bloc.')
    if (resource.url) entries.push({ kind: 'pdf', name: name(resource.name), data: await encoded(await read(resource.url)) })
    else entries.push({ kind: 'markdown', markdown: '## ' + name(resource.name) })
  }
  const response = await fetch(workspaceApi + '/documents/pochette-pdf', {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' },
    body: JSON.stringify({ title: title.trim().slice(0, 240) || 'Fiche sans titre', entries }), signal,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message ?? 'Le PDF de la fiche n’a pas pu être généré.')
  }
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = (title.trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').slice(0, 100) || 'fiche') + '.pdf'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
