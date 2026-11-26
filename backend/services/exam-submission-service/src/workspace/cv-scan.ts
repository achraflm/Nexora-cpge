import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { maxPhotoPixels, photoDimensions } from '../../../../document-processor/photo.mjs'
import { repairEquationSyntax, safeEquation } from '../../../../document-processor/equation.mjs'
import { cleanMath } from '../../../../document-processor/clean-math.mjs'
import { blocksSchema } from './domain'
import { ProcessorError, readProcessOutput, runProcessor } from './processor'

const runner = fileURLToPath(new URL('../../../../document-processor/cv_scan.py', import.meta.url))

type LocalCvConfig = {
  mode: 'local'
  python: string
  models: string
  maxSide: number
  formulaModels: 'primary' | 'ensemble'
  device: 'cpu' | 'auto'
}

type HttpCvConfig = {
  mode: 'http'
  url: string
  maxSide: number
  formulaModels: 'primary' | 'ensemble'
  device: 'cpu' | 'auto'
}

type CvConfig = LocalCvConfig | HttpCvConfig

class PersistentCvWorker {
  private child: ChildProcessWithoutNullStreams | null = null
  private configKey = ''
  private stderrTail = ''
  private queue: Promise<void> = Promise.resolve()
  private pendingLine: { resolve: (line: string) => void; reject: (error: Error) => void } | null = null
  private readyPromise: Promise<void> | null = null

  private ensureStarted(config: LocalCvConfig) {
    const key = `${config.python}|${config.models}|${config.maxSide}|${config.formulaModels}|${config.device}`
    if (this.child && !this.child.killed && this.child.exitCode === null && this.configKey === key && this.readyPromise) {
      return this.readyPromise
    }
    this.shutdown()
    this.configKey = key
    this.stderrTail = ''
    const child = spawn(config.python, [
      '-I', runner,
      '--serve',
      '--warmup',
      '--models', config.models,
      '--max-side', String(config.maxSide),
      '--formula-models', config.formulaModels,
      '--layout-device', config.device,
    ], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    this.child = child
    child.stdin.on('error', () => {})
    child.stderr.on('data', (chunk: Buffer) => {
      this.stderrTail = (this.stderrTail + chunk.toString('utf8')).slice(-1200)
    })

    const rl = createInterface({ input: child.stdout, crlfDelay: Infinity })
    let resolveReady!: () => void
    let rejectReady!: (error: Error) => void
    let isReady = false
    this.readyPromise = new Promise<void>((resolve, reject) => {
      resolveReady = resolve
      rejectReady = reject
    })

    rl.on('line', (line: string) => {
      if (!isReady) {
        isReady = true
        resolveReady()
        return
      }
      const pending = this.pendingLine
      this.pendingLine = null
      pending?.resolve(line)
    })

    const handleExit = (reason: string) => {
      rl.close()
      if (this.child === child) {
        this.child = null
        this.readyPromise = null
      }
      const detail = this.stderrTail.trim() || reason
      const err = new Error(detail)
      if (!isReady) {
        isReady = true
        rejectReady(err)
      }
      const pending = this.pendingLine
      this.pendingLine = null
      pending?.reject(err)
    }

    child.once('error', error => handleExit(error.message))
    child.once('close', code => handleExit(`cv_scan exited with code ${code ?? 'null'}`))

    return this.readyPromise
  }

  async recognize(config: LocalCvConfig, bytes: Buffer, signal: AbortSignal): Promise<Buffer> {
    let result!: Buffer
    const task = this.queue.then(async () => {
      if (signal.aborted) throw new Error('Aborted')
      await this.ensureStarted(config)
      const child = this.child
      if (!child) throw new Error('OCR worker unavailable')
      const responseLine = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.pendingLine = null
          this.shutdown()
          reject(new Error('OCR worker timed out'))
        }, 180_000)
        const onAbort = () => {
          clearTimeout(timer)
          this.pendingLine = null
          this.shutdown()
          reject(new Error('OCR aborted'))
        }
        signal.addEventListener('abort', onAbort, { once: true })
        this.pendingLine = {
          resolve: line => {
            clearTimeout(timer)
            signal.removeEventListener('abort', onAbort)
            resolve(line)
          },
          reject: err => {
            clearTimeout(timer)
            signal.removeEventListener('abort', onAbort)
            reject(err)
          },
        }
        const request = JSON.stringify({
          image_b64: bytes.toString('base64'),
          max_side: config.maxSide,
          formula_models: config.formulaModels,
          layout_device: config.device,
        })
        child.stdin.write(request + '\n')
      })
      const parsed = JSON.parse(responseLine) as { ok?: boolean; result?: unknown; error?: string }
      if (!parsed.ok || !parsed.result) {
        throw new Error(parsed.error || 'Empty OCR response')
      }
      result = Buffer.from(JSON.stringify(parsed.result), 'utf8')
    })
    this.queue = task.catch(() => {})
    await task
    return result
  }

  warmup(config: LocalCvConfig) {
    return this.ensureStarted(config).catch(() => {})
  }

  shutdown() {
    if (this.child && !this.child.killed) {
      this.child.kill()
    }
    this.child = null
    this.readyPromise = null
  }
}

const persistentWorker = new PersistentCvWorker()

async function recognizeViaHttp(config: HttpCvConfig, bytes: Buffer, signal: AbortSignal): Promise<Buffer> {
  const endpoint = new URL('/recognize', config.url)
  endpoint.searchParams.set('max_side', String(config.maxSide))
  endpoint.searchParams.set('formula_models', config.formulaModels)
  endpoint.searchParams.set('layout_device', config.device)
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: new Uint8Array(bytes),
    signal: AbortSignal.any([signal, AbortSignal.timeout(180_000)]),
    redirect: 'error',
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${text.slice(0, 300)}`)
  }
  return Buffer.from(text, 'utf8')
}

export function warmupCvWorker() {
  const config = cvScanConfig()
  if (config?.mode === 'local') void persistentWorker.warmup(config)
}

export function shutdownCvWorker() {
  persistentWorker.shutdown()
}

const LEGACY_REQUIRED_FILES = [
  'latin_PP-OCRv3_rec_mobile.onnx',
  'encoder.onnx',
  'decoder.onnx',
  'image_resizer.onnx',
  'tokenizer.json',
] as const

function hasValidModelWeights(models: string) {
  const hasLegacy = LEGACY_REQUIRED_FILES.every(file => existsSync(join(models, file)))
  const hasOcrRec =
    existsSync(join(models, 'latin_PP-OCRv5_rec_mobile.onnx')) ||
    existsSync(join(models, 'latin_PP-OCRv3_rec_mobile.onnx'))
  const hasNextVisionFormula =
    existsSync(join(models, 'mfr-1.5', 'encoder_model.onnx')) &&
    existsSync(join(models, 'mfr-1.5', 'decoder_model.onnx')) &&
    existsSync(join(models, 'mfr-1.5', 'tokenizer.json')) ||
    existsSync(join(models, 'formulanet-onnx', 'model.onnx')) &&
    existsSync(join(models, 'formulanet-onnx', 'config.json'))
  return hasLegacy || (hasOcrRec && hasNextVisionFormula)
}

export function cvScanConfig(): CvConfig | undefined {
  const maxSide = Number(process.env.DOCUMENT_CV_MAX_SIDE || 1800)
  const formulaModels = process.env.DOCUMENT_CV_FORMULA_MODELS?.trim() === 'primary' ? 'primary' : 'ensemble'
  const device = process.env.DOCUMENT_CV_DEVICE?.trim() === 'auto' ? 'auto' : 'cpu'
  if (!Number.isInteger(maxSide) || maxSide < 640 || maxSide > 2300) return undefined

  const rawUrl = process.env.DOCUMENT_CV_URL?.trim()
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { mode: 'http', url: parsed.origin, maxSide, formulaModels, device }
      }
    } catch {}
  }

  const python = process.env.DOCUMENT_CV_PYTHON?.trim()
  const models = process.env.DOCUMENT_CV_MODELS_DIR?.trim()
  if (python && models && isAbsolute(python) && isAbsolute(models) &&
    existsSync(python) && hasValidModelWeights(models)) {
    return { mode: 'local', python, models, maxSide, formulaModels, device }
  }
}

export function scanPhotoSupported(bytes: Buffer) {
  const [width, height] = photoDimensions(bytes)
  return Boolean(width && height && width * height <= maxPhotoPixels)
}

export function cvSourceSupported(mimes: readonly string[]) {
  return mimes.length === 1 && mimes[0] === 'application/pdf' ||
    mimes.length > 0 && mimes.every(mime => mime.startsWith('image/'))
}

export async function recognizeCvDocument(files: { mime: string; bytes: Uint8Array }[], signal: AbortSignal, report: (stage: string) => void) {
  if (!cvSourceSupported(files.map(file => file.mime))) throw new ProcessorError('Déposez un PDF ou des photos.')
  const isPdf = files[0].mime === 'application/pdf'
  const raster = isPdf ? readProcessOutput(await runProcessor({
    kind: 'PROCESS', files: [{ mime: files[0].mime, data: Buffer.from(files[0].bytes).toString('base64') }],
  }, signal, report)) : undefined
  const inputs = raster ? raster.pages.map(page => page.preview) : files.map(file => file.bytes)
  const result: Awaited<ReturnType<typeof recognizeCvScan>> = { pages: [], blocks: [], warnings: [], engine: '', bytesTotal: 0 }
  const engines = new Set<string>()
  if (isPdf) engines.add('PDF.js')
  for (const [index, input] of inputs.entries()) {
    const number = index + 1
    const page = await recognizeCvScan(Buffer.from(input), signal, stage => report(`${stage} (${number}/${inputs.length})`))
    result.pages.push(...page.pages.map(source => ({ ...source, number })))
    result.blocks.push(...page.blocks.map(block => ({ ...block, page: number })))
    const warnings = page.blocks.length ? page.warnings : ['Aucune région lisible.', ...page.warnings]
    result.warnings.push(...warnings.map(warning => `Page ${number} · ${warning}`.slice(0, 240)))
    for (const name of page.engine.split(' / ')) engines.add(name)
    result.bytesTotal += page.bytesTotal
    if (result.bytesTotal > 24 * 1024 * 1024 || !blocksSchema.safeParse(result.blocks).success) {
      throw new ProcessorError('Les aperçus ou régions dépassent la limite du document. Réduisez le nombre de pages.')
    }
  }
  if (!result.blocks.length) throw new ProcessorError('Aucune région lisible. Vérifiez la netteté de l’original.')
  return { ...result, engine: [...engines].join(' / ').slice(0, 200), warnings: result.warnings.slice(0, 24) }
}

export async function recognizeCvScan(bytes: Buffer, signal: AbortSignal, report: (stage: string) => void) {
  const config = cvScanConfig()
  if (!config) throw new ProcessorError('Le moteur de reconnaissance d’image est désactivé.')
  if (!scanPhotoSupported(bytes)) throw new ProcessorError('Image non prise en charge ou supérieure à 24 mégapixels.')
  report('Détection du texte et des formules')
  let output: ReturnType<typeof readProcessOutput>
  try {
    const stdout = config.mode === 'http'
      ? await recognizeViaHttp(config, bytes, signal)
      : await persistentWorker.recognize(config, bytes, signal)
    output = readProcessOutput(stdout)
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(-600) : String(error)
    console.error('[cv-scan] recognition failed:', detail)
    throw new ProcessorError('Le moteur OCR n’a pas pu lire cette image. Vérifiez que les poids sont installés.')
  }
  for (const block of output.blocks) {
    if (block.kind !== 'EQUATION') continue
    const cleaned = cleanMath(block.text)
    block.text = safeEquation(cleaned) ? cleaned : repairEquationSyntax(cleaned) ?? cleaned
    if (!safeEquation(block.text)) block.confidence = Math.min(block.confidence ?? .79, .79)
  }
  return output
}
