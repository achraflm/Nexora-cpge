import { currentUser, HttpError, requireUser } from '@cnc/common'
import { raw, Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { scanStudyWorkInput } from '../study-work-input'
import {
  blocksSchema, documentFilter, documentInput, documentPatch, exportInput, extractionInput, folderFilter, folderInput,
  folderPatch, pageNumber, processingInput, uuid, versionInput, versionNumber,
} from './domain'
import * as documents from './service'
import { parseUpload } from './uploads'
import { cvScanConfig, recognizeCvScan, scanPhotoSupported } from './cv-scan'
import { ProcessorError } from './processor'
import { regionIndex } from './regions'
import { compilePochettePdf } from './pochette-pdf'

export const workspaceRouter = Router()
const user = (req: Request) => currentUser(req).id
const id = (req: Request) => uuid.parse(req.params.id)

workspaceRouter.use((_req, res, next) => {
  res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
  next()
}, requireUser('STUDENT'))

workspaceRouter.get('/folders', async (req, res) => {
  res.json(await documents.listFolders(user(req), folderFilter.parse(req.query).archived === 'true'))
})
workspaceRouter.post('/folders', async (req, res) => {
  res.status(201).json(await documents.createFolder(user(req), folderInput.parse(req.body)))
})
workspaceRouter.patch('/folders/:id', async (req, res) => {
  res.json(await documents.updateFolder(user(req), id(req), folderPatch.parse(req.body)))
})
workspaceRouter.get('/folders/:id', async (req, res) => {
  res.json(await documents.getFolder(user(req), id(req)))
})
workspaceRouter.delete('/folders/:id', async (req, res) => {
  await documents.deleteFolder(user(req), id(req))
  res.status(204).end()
})
workspaceRouter.get('/documents', async (req, res) => {
  res.json(await documents.listDocuments(user(req), documentFilter.parse(req.query)))
})
workspaceRouter.post('/documents', async (req, res) => {
  res.status(201).json(await documents.createDocument(user(req), documentInput.parse(req.body)))
})
workspaceRouter.post('/documents/pochette-pdf', raw({ type: 'application/octet-stream', limit: '24mb', inflate: false }), async (req, res) => {
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  const pdf = await compilePochettePdf(req.body, controller.signal)
  download(res, 'application/pdf', 'fiche.pdf', pdf)
})
workspaceRouter.get('/documents/:id', async (req, res) => {
  res.json(await documents.getDocument(user(req), id(req)))
})
workspaceRouter.patch('/documents/:id', async (req, res) => {
  res.json(await documents.updateDocument(user(req), id(req), documentPatch.parse(req.body)))
})
workspaceRouter.get('/recognition', (_req, res) => {
  const available = Boolean(cvScanConfig())
  res.json({ provider: available ? 'cv' : null, photo: available })
})

let previewRunning = false
workspaceRouter.post('/recognition/photo', raw({ type: 'image/jpeg', limit: '5mb', inflate: false }), async (req, res) => {
  if (!cvScanConfig()) throw new HttpError(503, 'Le moteur local est indisponible.')
  if (!Buffer.isBuffer(req.body) || !scanPhotoSupported(req.body)) throw new HttpError(400, 'L’image est illisible ou trop grande.')
  if (previewRunning) throw new HttpError(429, 'Une photo est déjà en cours de transcription.')
  previewRunning = true
  const controller = new AbortController()
  const abort = () => controller.abort()
  res.once('close', abort)
  try {
    const { blocks, warnings } = await recognizeCvScan(req.body, controller.signal, () => {})
    res.json({ blocks, warnings })
  } catch (error) {
    if (!controller.signal.aborted) {
      if (error instanceof ProcessorError) throw new HttpError(502, error.message)
      throw error
    }
  } finally {
    res.off('close', abort)
    previewRunning = false
  }
})

workspaceRouter.put('/documents/:id/scan', raw({ type: 'multipart/form-data', limit: '17mb', inflate: false }), async (req, res) => {
  const originals = await parseUpload(req.body, req.is('multipart/form-data') ? req.get('content-type') : undefined)
  await documents.createScan(user(req), id(req), originals)
  res.status(202).json({ id: id(req) })
})
workspaceRouter.post('/documents/:id/scan', async (req, res) => {
  const input = z.union([
    z.strictObject({ version: z.number().int().positive().max(60), work: scanStudyWorkInput.optional(), reviewed: z.boolean().optional() }),
    z.strictObject({ action: z.literal('rerun'), base: z.number().int().min(0).max(59) }),
  ]).parse(req.body)
  if ('action' in input) {
    res.status(202).json(await documents.rerunScan(user(req), id(req), input.base))
  } else {
    res.json(await documents.confirmScan(user(req), id(req), input.version, input.work, input.reviewed))
  }
})
workspaceRouter.delete('/documents/:id/scan', async (req, res) => {
  await documents.discardScan(user(req), id(req))
  res.status(204).end()
})

workspaceRouter.put('/documents/:id/source', raw({ type: 'multipart/form-data', limit: '25mb', inflate: false }), async (req, res) => {
  const documentId = id(req)
  const originals = await parseUpload(req.body, req.is('multipart/form-data') ? req.get('content-type') : undefined)
  res.status(202).json(await documents.saveOriginals(user(req), documentId, originals))
})
workspaceRouter.get('/documents/:id/source/:order', async (req, res) => {
  const original = await documents.getOriginal(user(req), id(req), pageNumber.parse(req.params.order))
  download(res, original.mime, original.name, original.bytes)
})
workspaceRouter.get('/documents/:id/pages/:page', async (req, res) => {
  const preview = await documents.getPage(user(req), id(req), pageNumber.parse(req.params.page), req.query.view === 'thumb')
  res.type('image/jpeg').send(Buffer.from(preview))
})
workspaceRouter.post('/documents/:id/processing', async (req, res) => {
  const input = processingInput.parse(req.body)
  if (input.action === 'start') {
    res.status(202).json(await documents.startDigitization(user(req), id(req), input.provider))
    return
  }
  res.json(await documents.changeProcessing(user(req), id(req), input.action))
})
workspaceRouter.get('/documents/:id/versions/:number', async (req, res) => {
  res.json(await documents.getVersion(user(req), id(req), versionNumber.parse(req.params.number)))
})
workspaceRouter.get('/documents/:id/versions/:number/regions', async (req, res) => {
  const version = await documents.getVersion(user(req), id(req), versionNumber.parse(req.params.number))
  res.json(regionIndex(blocksSchema.parse(version.blocks), version.kind === 'VALIDATED'))
})
workspaceRouter.post('/documents/:id/versions', async (req, res) => {
  res.status(201).json(await documents.addVersion(user(req), id(req), versionInput.parse(req.body)))
})
workspaceRouter.post('/documents/:id/problems', async (req, res) => {
  const { blockId, folderId } = extractionInput.parse(req.body)
  res.status(201).json(await documents.createProblem(user(req), id(req), blockId, folderId))
})
workspaceRouter.post('/documents/:id/exports', async (req, res) => {
  res.status(202).json(await documents.queueExport(user(req), id(req), exportInput.parse(req.body).format))
})
workspaceRouter.get('/documents/:id/exports/:format', async (req, res) => {
  const { format } = exportInput.parse(req.params)
  const bytes = await documents.getExport(user(req), id(req), format)
  if (format === 'PDF') download(res, 'application/pdf', 'document.pdf', bytes)
  else if (format === 'HTML') download(res, 'text/html; charset=utf-8', 'document.html', bytes)
  else download(res, 'application/zip', 'document-latex.zip', bytes)
})

function download(res: Response, mime: string, name: string, bytes: Uint8Array) {
  const filename = encodeURIComponent(name).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16))
  res.set({
    'Content-Type': mime,
    'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
    'Content-Security-Policy': "sandbox; default-src 'none'",
  }).send(Buffer.from(bytes))
}
