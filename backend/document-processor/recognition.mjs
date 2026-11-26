import { maxPhotoPixels, photoDimensions } from './photo.mjs'
import { readFile } from 'node:fs/promises'
import { createCanvas, loadImage, pdfData, pdfjs } from './runtime.mjs'
import { figureRegions, reconstruct, textLines } from './layout.mjs'

const maxPages = 24
const maxPixels = maxPhotoPixels
const pageSide = 2300
const previewBytes = 24 * 1024 * 1024

function imagePage(canvas, number) {
  const scale = Math.min(1, 400 / Math.max(canvas.width, canvas.height))
  const small = createCanvas(Math.max(1, Math.round(canvas.width * scale)), Math.max(1, Math.round(canvas.height * scale)))
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height)
  return {
    number, width: canvas.width, height: canvas.height,
    preview: canvas.toBuffer('image/jpeg', 87), thumbnail: small.toBuffer('image/jpeg', 75),
  }
}

async function renderPhoto(bytes, number) {
  const [width, height] = photoDimensions(bytes)
  if (!width || !height || width * height > maxPixels) throw new Error('Unsupported photo dimensions.')
  const image = await loadImage(bytes)
  if (!image.width || !image.height || image.width * image.height > maxPixels) throw new Error('Unsupported decoded photo dimensions.')
  const scale = Math.min(1, pageSide / Math.max(image.width, image.height))
  const canvas = createCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)))
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return imagePage(canvas, number)
}

async function processPdf(bytes, report, add) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes), ...pdfData, maxImageSize: maxPixels, isEvalSupported: false,
    enableXfa: false, stopAtErrors: true, useSystemFonts: false, useWorkerFetch: false,
  })
  try {
    const pdf = await task.promise
    if (pdf.numPages < 1 || pdf.numPages > maxPages) throw new Error('PDF must contain between 1 and 24 pages.')
    for (let number = 1; number <= pdf.numPages; number++) {
      report(`Page ${number}/${pdf.numPages}`)
      const page = await pdf.getPage(number)
      const viewport = page.getViewport({ scale: 1 })
      if (!Number.isFinite(viewport.width + viewport.height) || viewport.width < 1 || viewport.height < 1) throw new Error('Invalid PDF page size.')
      const scaled = page.getViewport({ scale: Math.min(4, pageSide / Math.max(viewport.width, viewport.height)) })
      const canvas = createCanvas(Math.max(1, Math.ceil(scaled.width)), Math.max(1, Math.ceil(scaled.height)))
      const context = canvas.getContext('2d')
      await page.render({ canvasContext: context, canvas, viewport: scaled, annotationMode: pdfjs.AnnotationMode.DISABLE }).promise
      const lines = await textLines(page, viewport)
      const figures = await figureRegions(page, viewport)
      page.cleanup()
      add(imagePage(canvas, number), reconstruct(number, lines, figures))
    }
  } finally {
    await task.destroy()
  }
}

export async function processOriginals(files, report = () => {}) {
  const blocks = []
  const pages = []
  const warnings = []
  let total = 0
  let characters = 0
  let figures = 0
  let clipped = false
  function add(page, recognized) {
    total += page.preview.length + page.thumbnail.length
    if (total > previewBytes) throw new Error('Rendered pages exceed the storage limit.')
    pages.push(page)
    if (!recognized.some(block => block.kind !== 'FIGURE')) warnings.push(`Page ${page.number}: aucun texte extrait. Transcription manuelle disponible.`)
    for (const block of recognized) {
      const nextFigures = figures + Number(block.kind === 'FIGURE')
      if (blocks.length >= 1200 || characters + block.text.length > 160000 || nextFigures > 80) {
        clipped = true
        continue
      }
      figures = nextFigures
      characters += block.text.length
      blocks.push(block)
    }
  }
  if (files[0]?.mime === 'application/pdf') {
    await processPdf(await readFile(files[0].path), report, add)
  } else {
    for (const [index, file] of files.entries()) {
      report(`Page ${index + 1}/${files.length}`)
      add(await renderPhoto(await readFile(file.path), index + 1), [])
    }
  }
  if (clipped) warnings.push('Le brouillon a atteint la limite de taille. Consultez les pages originales.')
  const engine = `PDF.js ${pdfjs.version} / digitization-layout 1`
  return { pages, blocks, warnings, engine }
}
