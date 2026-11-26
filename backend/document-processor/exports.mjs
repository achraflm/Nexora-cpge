import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createCanvas, katex, loadImage, pdfjs } from './runtime.mjs'
import { photoDimensions } from './photo.mjs'
import { zip } from './zip.mjs'
import { safeEquation } from './equation.mjs'
import { inlineMarkdown, sheetMarkdown } from './pochette-markdown.mjs'

export { safeEquation } from './equation.mjs'

const maxFigureBytes = 9 * 1024 * 1024
const headingLevel = { TITLE: 1, SECTION: 2, PROBLEM: 2, PART: 3, QUESTION: 4, SUBQUESTION: 5 }
export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

export function escapeTex(text) {
  return text.replace(/[\\{}#$%&_~^]/g, char => ({
    '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
  })[char] ?? '\\' + char)
}

export async function cropImage(image, box) {
  const left = Math.floor(box.x * image.width)
  const top = Math.floor(box.y * image.height)
  const width = Math.max(1, Math.min(image.width - left, Math.ceil((box.x + box.w) * image.width) - left))
  const height = Math.max(1, Math.min(image.height - top, Math.ceil((box.y + box.h) * image.height) - top))
  const canvas = createCanvas(width, height)
  canvas.getContext('2d').drawImage(image, left, top, width, height, 0, 0, width, height)
  return canvas.toBuffer('image/jpeg', 92)
}

async function figuresFor(blocks, pageFiles, prefix = '') {
  const result = new Map()
  let size = 0
  let activePage, image
  for (const block of blocks) {
    if (block.kind !== 'FIGURE') continue
    if (block.page !== activePage) {
      const file = pageFiles[String(block.page)]
      if (!file) throw new Error('A figure source page is missing.')
      image = await loadImage(await readFile(file))
      activePage = block.page
    }
    const bytes = await cropImage(image, block.bounds)
    size += bytes.length
    if (size > maxFigureBytes) throw new Error('Figure assets exceed the export limit.')
    result.set(block.id, { name: `figures/${prefix}figure-${result.size + 1}.jpg`, bytes })
  }
  return result
}

function mathHtml(text, displayMode) {
  if (!safeEquation(text)) return '<span>Formule à corriger.</span>'
  return katex.renderToString(text, { output: 'mathml', displayMode, throwOnError: false, trust: false, maxExpand: 200, maxSize: 20 })
}

function pageSections(blocks) {
  const groups = []
  for (const block of blocks) {
    const last = groups.at(-1)
    if (last && last[0].page === block.page && last[0].layout?.section === block.layout?.section) last.push(block)
    else groups.push([block])
  }
  return groups
}

function layoutColumns(blocks) {
  if (!blocks.some(block => block.layout?.column === 2)) return [blocks]
  return [blocks.filter(block => block.layout?.column !== 2), blocks.filter(block => block.layout?.column === 2)]
}

function lineGroups(blocks) {
  const groups = []
  for (const block of blocks) {
    const last = groups.at(-1)
    if (block.layout?.inline && last?.[0].layout?.inline && last[0].layout.line === block.layout.line) last.push(block)
    else groups.push([block])
  }
  return groups
}

function tableHtml(text) {
  const rows = text.split('\n').filter(row => row.trim()).map(row => row.split('|'))
  return '<table>' + rows.map(row => '<tr>' + row.map(cell => '<td>' + escapeHtml(cell.trim()) + '</td>').join('') + '</tr>').join('') + '</table>'
}

function latexTable(text) {
  const rows = text.split('\n').filter(row => row.trim()).map(row => row.split('|'))
  const columns = Math.max(0, ...rows.map(row => row.length))
  if (!columns || columns > 10) return escapeTex(text).replaceAll('\n', '\\par\n')
  const width = (0.76 / columns).toFixed(3)
  const spec = ('|p{' + width + '\\linewidth}').repeat(columns) + '|'
  const content = rows.map(row => Array.from({ length: columns }, (_, index) =>
    escapeTex(row[index]?.trim() ?? '')).join(' & ') + ' \\\\ \\hline')
  return ['\\begin{center}', '\\begin{tabular}{' + spec + '}', '\\hline', ...content, '\\end{tabular}', '\\end{center}'].join('\n')
}

export function offlineHtml(title, blocks, figures) {
  const ids = new Map(blocks.map((block, index) => [block.id, index]))
  function blockHtml(block) {
    const index = ids.get(block.id)
    const text = escapeHtml(block.text)
    if (block.layout?.inline) {
      const content = block.kind === 'EQUATION' ? mathHtml(block.text, false) : text
      return `<span id="b-${index + 1}" data-page="${block.page}">${content}</span>`
    }
    const prefix = `<section id="b-${index + 1}" data-page="${block.page}">`
    const level = headingLevel[block.kind]
    if (level) return prefix + `<h${level}>${text}</h${level}></section>`
    if (block.kind === 'TABLE') return prefix + tableHtml(block.text) + '</section>'
    if (block.kind === 'EQUATION') return prefix + mathHtml(block.text, true) + '</section>'
    if (block.kind === 'FIGURE') {
      const { bytes } = figures.get(block.id)
      return prefix + `<figure><img loading="lazy" alt="${text || 'Figure'}" src="data:image/jpeg;base64,${bytes.toString('base64')}"><figcaption>${text}</figcaption></figure></section>`
    }
    return prefix + `<p>${text}</p></section>`
  }
  const contents = pageSections(blocks).map(group => {
    const columns = layoutColumns(group).map(column => lineGroups(column).map(line => {
      const contents = line.map(blockHtml).join(' ')
      return line[0].layout?.inline ? `<p>${contents}</p>` : contents
    }).join('\n'))
    const style = group.some(block => block.layout?.separator) ? 'columns column-rule' : 'columns'
    return columns.length === 2 ? `<div class="${style}">${columns.map(column => `<div>${column}</div>`).join('')}</div>` : columns[0]
  })
  const toc = blocks.flatMap((block, index) => headingLevel[block.kind]
    ? [`<li><a href="#b-${index + 1}">${escapeHtml(block.text)}</a></li>`] : [])
  return Buffer.from(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>${escapeHtml(title)}</title><style>
body{font:1rem/1.65 system-ui,sans-serif;max-width:72ch;margin:auto;padding:2rem;color:#171824}
img{max-width:100%;height:auto}p{white-space:pre-wrap;overflow-wrap:anywhere}table{border-collapse:collapse}
td{border:1px solid #aaa;padding:.35rem}figcaption{font-size:.9rem}math{overflow-x:auto}
.columns{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1.2rem}
.column-rule>div+div{border-inline-start:1px solid #aaa;padding-inline-start:.6rem}
</style><main><h1>${escapeHtml(title)}</h1>${toc.length ? `<nav aria-label="Sommaire"><ol>${toc.join('')}</ol></nav>` : ''}
${contents.join('\n')}</main></html>`)
}

function latexPreamble(title, extra = '') {
  const lines = [
    '\\documentclass[11pt,a4paper]{article}', '\\usepackage{fontspec,amsmath,amssymb,graphicx,multicol}',
    extra, '\\setlength{\\parindent}{0pt}', '\\setlength{\\parskip}{5pt}', '\\begin{document}',
    '\\section*{' + escapeTex(title).replace(/\n/g, ' ') + '}',
  ]
  return lines
}

function latexBlocks(blocks, figures) {
  const lines = []
  const correctFormula = '\\emph{Formule à corriger.}'
  function renderBlock(block) {
    const level = headingLevel[block.kind]
    const text = escapeTex(block.text)
    if (level) {
      const command = level < 3 ? 'section' : level === 3 ? 'subsection' : 'subsubsection'
      lines.push(`\\${command}*{${text.replace(/\n/g, ' ')}}`)
    } else if (block.kind === 'FIGURE') {
      const { name } = figures.get(block.id)
      lines.push(`\\begin{center}\\includegraphics[width=.9\\linewidth,height=.65\\textheight,keepaspectratio]{${name}}\\par\n${text}\\end{center}`)
    } else if (block.kind === 'EQUATION') {
      lines.push(safeEquation(block.text) ? `\\[${block.text}\\]` : correctFormula + '\\par')
    } else if (block.kind === 'TABLE') {
      lines.push(latexTable(block.text))
    } else {
      lines.push(text.split('\n').map(line => line || '\\strut').join('\\par\n') + '\\par')
    }
  }
  let page = 0
  for (const group of pageSections(blocks)) {
    if (page !== group[0].page) {
      page = group[0].page
      lines.push(`\\par\\smallskip\\textit{Page source ${page}}\\par`)
    }
    const columns = layoutColumns(group)
    if (columns.length === 2) {
      lines.push('\\begingroup')
      if (group.some(block => block.layout?.separator)) lines.push('\\setlength{\\columnseprule}{0.4pt}')
      lines.push('\\begin{multicols*}{2}')
    }
    for (const [index, column] of columns.entries()) {
      if (index) lines.push('\\columnbreak')
      for (const line of lineGroups(column)) {
        if (!line[0].layout?.inline) renderBlock(line[0])
        else lines.push(line.map(block => block.kind === 'EQUATION'
          ? safeEquation(block.text) ? `$${block.text}$` : correctFormula
          : escapeTex(block.text)).join(' ') + '\\par')
      }
    }
    if (columns.length === 2) lines.push('\\end{multicols*}', '\\endgroup')
  }
  return lines
}

export function latexDocument(title, blocks, figures) {
  return [...latexPreamble(title), ...latexBlocks(blocks, figures), '\\end{document}', ''].join('\n')
}

export async function exportDocument(format, { title, blocks, pageFiles }, root) {
  const figures = await figuresFor(blocks, pageFiles)
  if (format === 'HTML') return offlineHtml(title, blocks, figures)
  const tex = latexDocument(title, blocks, figures)
  const assets = [...figures.values()].map(asset => [asset.name, asset.bytes])
  if (format === 'LATEX') {
    return zip([
      ['main.tex', tex],
      ['README.txt', 'Compilation : xelatex -no-shell-escape -halt-on-error main.tex\nConserver le dossier figures auprès de main.tex. Les figures sont des extraits des pages originales.\n'],
      ...assets,
    ])
  }
  await mkdir(join(root, 'figures'), { recursive: true })
  await writeFile(join(root, 'main.tex'), tex)
  for (const [name, bytes] of assets) await writeFile(join(root, name), bytes)
  return compilePdf(root)
}

function compilePdf(root) {
  execFileSync('xelatex', ['-no-shell-escape', '-halt-on-error', '-interaction=nonstopmode', 'main.tex'], {
    cwd: root, timeout: 50_000, maxBuffer: 256 * 1024, stdio: ['ignore', 'ignore', 'ignore'],
    env: { ...process.env, openin_any: 'p', openout_any: 'p' },
  })
  return readFile(join(root, 'main.pdf'))
}

function noteTex(markdown) {
  function inline(value) {
    return inlineMarkdown(value).map(piece => {
      if (piece.kind === 'math') return safeEquation(piece.value) ? '$' + piece.value + '$' : '\\emph{Formule à corriger.}'
      const escaped = escapeTex(piece.value)
      if (piece.kind === 'bold') return '\\textbf{' + inline(piece.value) + '}'
      if (piece.kind === 'italic') return '\\textit{' + inline(piece.value) + '}'
      if (piece.kind === 'code') return '\\texttt{' + escaped + '}'
      return escaped
    }).join('')
  }
  return sheetMarkdown(markdown).map(line => {
    if (line.kind === 'math') return safeEquation(line.value) ? '\\[' + line.value + '\\]' : '\\emph{Formule à corriger.}\\par'
    if (line.kind === 'heading') return '\\subsection*{' + inline(line.value) + '}'
    if (line.kind === 'code') return line.value.split('\n').map(text => '\\texttt{' + escapeTex(text) + '}\\par').join('\n')
    return (line.kind === 'bullet' ? '\\textbullet{} ' : '') + inline(line.value) + '\\par'
  })
}

export async function exportSheetPdf({ title, entries }, root) {
  await mkdir(join(root, 'figures'), { recursive: true })
  const lines = latexPreamble(title, '\\usepackage{pdfpages}')
  let includedPages = 0
  for (const [index, entry] of entries.entries()) {
    if (entry.kind === 'markdown') {
      lines.push(...noteTex(entry.markdown), '\\medskip')
      continue
    }
    lines.push('\\subsection*{' + escapeTex(entry.name).replace(/[\r\n]/g, ' ') + '}')
    if (entry.kind === 'regions') {
      const pageFiles = {}
      for (const page of entry.pages) {
        pageFiles[page.number] = join(root, 'source-' + index + '-' + page.number + '.jpg')
        await writeFile(pageFiles[page.number], Buffer.from(page.data, 'base64'))
      }
      const figures = await figuresFor(entry.blocks, pageFiles, index + '-')
      for (const { name, bytes } of figures.values()) await writeFile(join(root, name), bytes)
      lines.push(...latexBlocks(entry.blocks, figures))
    } else if (entry.kind === 'pdf') {
      const bytes = Buffer.from(entry.data, 'base64')
      if (!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))) throw new Error('Invalid embedded PDF')
      const pdf = pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, enableXfa: false, stopAtErrors: true })
      try {
        includedPages += (await pdf.promise).numPages
        if (includedPages > 96) throw new Error('Too many embedded pages')
      } finally { await pdf.destroy() }
      const name = 'attachment-' + index + '.pdf'
      await writeFile(join(root, name), bytes)
      lines.push('\\includepdf[pages=-]{' + name + '}')
    } else {
      const bytes = Buffer.from(entry.data, 'base64')
      const [width, height] = photoDimensions(bytes)
      if (!width || !height || width * height > 24_000_000) throw new Error('Invalid attachment image')
      const image = await loadImage(bytes)
      const scale = Math.min(1, Math.sqrt(6_000_000 / (image.width * image.height)))
      const name = 'attachment-' + index + '.jpg'
      const canvas = createCanvas(Math.max(1, Math.floor(image.width * scale)), Math.max(1, Math.floor(image.height * scale)))
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      await writeFile(join(root, name), canvas.toBuffer('image/jpeg', 94))
      lines.push('\\begin{center}\\includegraphics[width=.94\\linewidth,height=.72\\textheight,keepaspectratio]{' + name + '}\\end{center}')
    }
  }
  await writeFile(join(root, 'main.tex'), [...lines, '\\end{document}', ''].join('\n'))
  return compilePdf(root)
}
