import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { exportDocument, exportSheetPdf } from './exports.mjs'
import { processOriginals } from './recognition.mjs'

try {
  const chunks = []
  let inputLength = 0
  for await (const chunk of process.stdin) {
    inputLength += chunk.length
    if (inputLength > 35 * 1024 * 1024) throw new Error('Job input too large.')
    chunks.push(chunk)
  }
  const spec = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const root = await mkdtemp(join(tmpdir(), 'workspace-'))
  if (spec.kind === 'PROCESS') {
    const sources = []
    for (const [index, file] of spec.files.entries()) {
      const path = join(root, `source-${index}`)
      await writeFile(path, Buffer.from(file.data, 'base64'))
      sources.push({ mime: file.mime, path })
    }
    const report = stage => process.stderr.write(`STAGE:${stage}\n`)
    const result = await processOriginals(sources, report)
    const pages = result.pages.map(page => ({
      ...page, preview: page.preview.toString('base64'), thumbnail: page.thumbnail.toString('base64'),
    }))
    process.stdout.write(JSON.stringify({ ...result, pages }))
  } else if (spec.kind === 'SHEET_PDF') {
    process.stdout.write(await exportSheetPdf(spec, root))
  } else {
    const pageFiles = {}
    for (const [page, bytes] of Object.entries(spec.pages)) {
      if (!/^(?:[1-9]|1\d|2[0-4])$/.test(page)) throw new Error('Invalid page number.')
      pageFiles[page] = join(root, `page-${page}.jpg`)
      await writeFile(pageFiles[page], Buffer.from(bytes, 'base64'))
    }
    process.stdout.write(await exportDocument(spec.kind, { title: spec.title, blocks: spec.blocks, pageFiles }, root))
  }
} catch {
  // The invoking process records a safe error. Content and library stack traces stay in the sandbox.
  process.exitCode = 1
}
