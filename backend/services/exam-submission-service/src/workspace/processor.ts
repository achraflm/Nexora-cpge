import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { maxPages, type DigitalBlock, type ExportFormat } from '../../../../../shared/digitization/contracts'
import { blocksSchema } from './domain'

type ProcessInput = { kind: 'PROCESS'; files: { mime: string; data: string }[] }
type ExportInput = { kind: ExportFormat; title: string; blocks: DigitalBlock[]; pages: Record<number, string> }
export type SheetEntry =
  | { kind: 'markdown'; markdown: string }
  | { kind: 'regions'; name: string; blocks: DigitalBlock[]; pages: { number: number; data: string }[] }
  | { kind: 'pdf' | 'image'; name: string; data: string }
type SheetInput = { kind: 'SHEET_PDF'; title: string; entries: SheetEntry[] }

const maxArtifact = 16 * 1024 * 1024
const maxPreviewBytes = 24 * 1024 * 1024
const maxProcessOutput = 35 * 1024 * 1024

export class ProcessorError extends Error {}

export function runProcessor(input: ProcessInput | ExportInput | SheetInput, signal: AbortSignal, progress: (stage: string) => void) {
  const image = process.env.DOCUMENT_PROCESSOR_IMAGE || 'nexora-documents:local'
  if (!image || !/^[\w][\w./:@-]*$/.test(image)) throw new ProcessorError('L’image Docker du moteur de numérisation est indisponible.')
  const name = 'nexora-documents-' + randomUUID()
  const outputLimit = input.kind === 'PROCESS' ? maxProcessOutput : maxArtifact
  const dockerArgs = [
    'run', '--rm', '--name', name, '--interactive', '--pull=never', '--network=none', '--read-only',
    '--cap-drop=ALL', '--security-opt=no-new-privileges', '--user=65534:65534',
    '--memory=768m', '--memory-swap=768m', '--cpus=1', '--pids-limit=64',
    '--ulimit', 'fsize=50331648:50331648', '--tmpfs', '/tmp:rw,noexec,nosuid,size=134217728',
    image,
  ]
  return new Promise<Buffer>((resolve, reject) => {
    if (signal.aborted) {
      reject(new ProcessorError('Processing was interrupted.'))
      return
    }
    const child = spawn('docker', dockerArgs, { shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
    const output: Buffer[] = []
    let size = 0
    let stderr = ''
    let failure: ProcessorError | undefined
    function stop(message: string) {
      failure ??= new ProcessorError(message)
      child.kill()
    }
    const abort = () => stop('Processing was interrupted.')
    signal.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(() => stop('Processing exceeded the time limit.'), 100_000)
    child.stdin.on('error', () => {})
    child.stdout.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > outputLimit) stop('Generated files exceed the size limit.')
      else output.push(chunk)
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString('utf8')).slice(-4096)
      const lines = stderr.split('\n')
      stderr = lines.pop() ?? ''
      for (const line of lines) {
        if (line === 'STAGE:Initialisation du moteur local' || /^STAGE:(?:Page|Reconnaissance locale) \d{1,2}\/\d{1,2}$/.test(line)) {
          progress(line.slice(6))
        }
      }
    })
    child.once('error', () => { failure ??= new ProcessorError('The isolated processor is unavailable.') })
    child.once('close', code => {
      signal.removeEventListener('abort', abort)
      clearTimeout(timer)
      if (code !== 0 && code !== 1) {
        const cleanup = spawn('docker', ['rm', '-f', name], { shell: false, windowsHide: true, stdio: 'ignore' })
        const cleanupTimer = setTimeout(() => cleanup.kill(), 8000)
        cleanup.on('error', () => {})
        cleanup.on('close', () => clearTimeout(cleanupTimer))
      }
      if (failure) reject(failure)
      else if (code === 125) reject(new ProcessorError('The isolated processor or its image is unavailable.'))
      else if (code !== 0) reject(new ProcessorError('The source could not be processed or the export could not be generated.'))
      else resolve(Buffer.concat(output))
    })
    child.stdin.end(JSON.stringify(input))
  })
}

const resultSchema = z.object({
  engine: z.string().max(200), warnings: z.array(z.string().max(240)).max(maxPages + 1), blocks: blocksSchema,
  pages: z.array(z.object({
    number: z.number().int().min(1).max(maxPages),
    width: z.number().int().min(1).max(2301), height: z.number().int().min(1).max(2301),
    preview: z.string().max(maxPreviewBytes * 2), thumbnail: z.string().max(800_000),
  })).min(1).max(maxPages),
})

export function readProcessOutput(bytes: Buffer) {
  const result = resultSchema.parse(JSON.parse(bytes.toString('utf8')))
  let bytesTotal = 0
  const pages = result.pages.map(({ preview, thumbnail, ...page }, index) => {
    const image = Buffer.from(preview, 'base64')
    const small = Buffer.from(thumbnail, 'base64')
    bytesTotal += image.length + small.length
    const jpeg = (bytes: Buffer) => bytes.length >= 4 && bytes.readUInt16BE(0) === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9
    if (page.number !== index + 1 || !jpeg(image) || !jpeg(small)) {
      throw new ProcessorError('The processor returned invalid page previews.')
    }
    return { ...page, preview: image, thumbnail: small }
  })
  if (bytesTotal > maxPreviewBytes || result.blocks.some(block => block.page > pages.length)) {
    throw new ProcessorError('The processing result exceeded a workspace limit.')
  }
  return { ...result, pages, bytesTotal }
}

export function checkExport(bytes: Buffer, format: ExportFormat) {
  const signatures = { PDF: '%PDF-', LATEX: 'PK\u0003\u0004', HTML: '<!doctype html>' }
  if (!bytes.length || bytes.length > maxArtifact || !bytes.subarray(0, 15).toString().startsWith(signatures[format])) {
    throw new ProcessorError('The processor returned an invalid export.')
  }
  return bytes
}
