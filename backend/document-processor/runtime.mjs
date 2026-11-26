import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

// The override lets the local evaluation reuse the frontend's pinned packages.
const require = createRequire(process.env.DOCUMENT_WORKER_MODULES || import.meta.url)
const pdfEntry = require.resolve('pdfjs-dist/legacy/build/pdf.mjs')
const pdfRoot = dirname(require.resolve('pdfjs-dist/package.json'))

export const pdfjs = await import(pathToFileURL(pdfEntry).href)
export const { createCanvas, loadImage } = require('@napi-rs/canvas')
export const katex = require('katex')
const dataDirectory = name => join(pdfRoot, name).replaceAll('\\', '/') + '/'
export const pdfData = {
  standardFontDataUrl: dataDirectory('standard_fonts'),
  cMapUrl: dataDirectory('cmaps'),
  wasmUrl: dataDirectory('wasm'),
}
