import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const repo = new URL('../../../', import.meta.url)
process.env.DOCUMENT_WORKER_MODULES ||= fileURLToPath(new URL('frontend/package.json', repo))
const { cleanMath } = await import('../clean-math.mjs')
const { processOriginals } = await import('../recognition.mjs')
const { exportDocument, latexDocument, offlineHtml, safeEquation } = await import('../exports.mjs')
const { createCanvas, loadImage } = await import('../runtime.mjs')

test('HTML and LaTeX keep inline math in a section with two ordered columns', () => {
  const left = { section: 2, column: 1, line: 1, inline: true }
  const blocks = [
    { id: 'a', page: 1, text: 'Soit', kind: 'TEXT', layout: left },
    { id: 'b', page: 1, text: 'a_{1}^{2}', kind: 'EQUATION', layout: left },
    { id: 'c', page: 1, text: 'Colonne droite', kind: 'TEXT', layout: { section: 2, column: 2, line: 1, separator: true } },
  ]
  const html = offlineHtml('Exercice', blocks, new Map()).toString()
  assert.match(html, /class="columns column-rule"/)
  assert.match(html, /<msubsup>/)
  const tex = latexDocument('Exercice', blocks, new Map())
  assert.match(tex, /\\begin\{multicols\*\}\{2\}/)
  assert.match(tex, /Soit \$a_\{1\}\^\{2\}\$/)
  assert.match(tex, /\\columnbreak\nColonne droite/)
})

test('a figure caption starts after the TeX paragraph command', () => {
  const blocks = [{ id: 'a', page: 1, kind: 'FIGURE', text: 'Figure géométrique' }]
  const tex = latexDocument('Exercice', blocks, new Map([['a', { name: 'figures/figure-1.jpg' }]]))
  assert.match(tex, /\}\\par\s+Figure géométrique/)
})

test('recognition validation accepts hyperbolic functions used in scientific notes', () => {
  assert.ok(safeEquation(String.raw`\eta=\frac{\tanh(mL)}{mL}`))
})

test('OCR cleanup closes missing braces and preserves meaningful LaTeX spacing', () => {
  assert.equal(cleanMath(' \\frac{1}{x\u200B '), '\\frac{1}{x}')
  assert.equal(cleanMath('\\ sqrt{15'), '\\sqrt{15}')
  assert.equal(cleanMath('\\sin\u00a0x + \\text{kg mol}'), '\\sin x + \\text{kg mol}')
  assert.equal(cleanMath('\\text{\\{x\\}'), '\\text{\\{x\\}}')
  assert.equal(cleanMath('x}'), 'x}')
})

test('extracts embedded text, ordered pages and raster figures from two existing CPGE papers', async () => {
  const inputs = [
    ['maths/CCINP_MP_2024_Maths_1_Enonce.pdf', 4, /mathématiques/i],
    ['info/CCINP_MP_2024_Informatique_Enonce.pdf', 8, /informatique/i],
  ]
  for (const [file, count, sample] of inputs) {
    const path = fileURLToPath(new URL('frontend/public/annales/ccinp/mp/' + file, repo))
    const result = await processOriginals([{ path, mime: 'application/pdf' }])
    assert.deepEqual(result.pages.map(page => page.number), Array.from({ length: count }, (_, index) => index + 1))
    assert.ok(result.blocks.some(block => sample.test(block.text)))
    assert.ok(result.blocks.some(block => block.kind === 'QUESTION'))
    assert.ok(result.blocks.some(block => block.kind === 'FIGURE' && block.bounds.w > 0))
    assert.ok(result.pages.every(page => page.preview.readUInt16BE(0) === 0xffd8))
    assert.deepEqual(result.warnings, [])
  }
})

test('photos produce actual ordered JPEG previews and report missing OCR', async t => {
  const root = await mkdtemp(join(tmpdir(), 'digital-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const path = join(root, 'source.png')
  const canvas = createCanvas(70, 35)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'blue'
  ctx.fillRect(0, 0, 70, 35)
  await writeFile(path, canvas.toBuffer('image/png'))
  const result = await processOriginals([{ path, mime: 'image/png' }, { path, mime: 'image/png' }])
  assert.deepEqual(result.pages.map(({ number, width, height }) => [number, width, height]), [[1, 70, 35], [2, 70, 35]])
  assert.deepEqual(result.blocks, [])
  assert.equal(result.warnings.length, 2)
})

test('offline HTML renders math, includes real crop pixels, and escapes student content', async t => {
  const root = await mkdtemp(join(tmpdir(), 'digital-export-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const preview = join(root, 'page.jpg')
  const canvas = createCanvas(100, 80)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'blue'
  ctx.fillRect(50, 0, 50, 40)
  await writeFile(preview, canvas.toBuffer('image/jpeg'))
  const spec = {
    title: '<script>ignored</script>', pageFiles: { 1: preview }, blocks: [
      { id: 'a', page: 1, kind: 'EQUATION', text: '\\frac{1}{2}' },
      { id: 'b', page: 1, kind: 'FIGURE', text: 'Un segment', bounds: { x: 0.5, y: 0, w: 0.5, h: 0.5 } },
    ],
  }
  const html = (await exportDocument('HTML', spec, root)).toString()
  assert.ok(html.includes('<math'))
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(!html.includes('<script>'))
  const crop = await loadImage(Buffer.from(html.match(/src="data:image\/jpeg;base64,([^"]+)"/)[1], 'base64'))
  assert.deepEqual([crop.width, crop.height], [50, 40])
  const zip = await exportDocument('LATEX', spec, root)
  assert.equal(zip.readUInt32LE(0), 0x04034b50)
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50)
  assert.ok(zip.includes(Buffer.from('main.tex')))
  assert.ok(zip.includes(Buffer.from('figures/figure-1.jpg')))
})

test('TeX compilation input contains only escaped text and validated math commands', () => {
  assert.ok(safeEquation('\\sum_{n=0}^{2} n^2'))
  assert.ok(!safeEquation('\\input{file}'))
  const tex = latexDocument('Texte #1', [
    { page: 1, kind: 'EQUATION', text: '\\input{file}' },
    { page: 1, kind: 'TEXT', text: '\\input{note}' },
  ], new Map())
  assert.ok(tex.includes('Texte \\#1'))
  assert.ok(tex.includes('Formule à corriger.'))
  assert.ok(tex.includes('\\textbackslash{}input'))
  assert.ok(!tex.includes('\\input{file}'))
  assert.ok(!tex.includes('\\input{note}'))
})
