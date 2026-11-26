import { randomUUID } from 'node:crypto'
import { pdfjs } from './runtime.mjs'

const { OPS, Util } = pdfjs

export function blockKind(text) {
  if (/^(premier|deuxième|troisième|quatrième|\d+[eè]me)\s+problème|^probl[eè]me(?:\s+(?:[IVX]+|\d+|[A-Z])\b|\s*[:.–-])/i.test(text)) return 'PROBLEM'
  if (/^(?:partie\s+(?:[IVX]+|\d+|[A-Z])\b|[IVX]{1,5}\s*[.\-–]\s*\p{L})/iu.test(text)) return 'PART'
  if (/^(?:sous[- ]question\b|\d+\s*\.\s*\d+[.)]?)(?:\s|$)/i.test(text)) return 'SUBQUESTION'
  if (/^(?:(?:question\s+|Q\s*)(?:\d+|[IVX]+)\s*[.):–—-]?|\d+[.)])(?:\s|$)/i.test(text)) return 'QUESTION'
  if (/^exercice\s+(?:\d+|[IVX]+)\b/i.test(text)) return 'PROBLEM'
  if (/^(?:section|chapitre)\s+(?:\d+|[IVX]+)\b/i.test(text)) return 'SECTION'
  if (/^d[ée]finition\b/i.test(text)) return 'DEFINITION'
  if (/^th[ée]or[èe]me\b/i.test(text)) return 'THEOREM'
  if (/^(?:preuve|d[ée]monstration)\b/i.test(text)) return 'PROOF'
  return 'TEXT'
}

function bounds(x, y, width, height, viewport) {
  const x1 = Math.max(0, x / viewport.width)
  const y1 = Math.max(0, y / viewport.height)
  const x2 = Math.min(1, (x + width) / viewport.width)
  const y2 = Math.min(1, (y + height) / viewport.height)
  if (x2 - x1 < 0.001 || y2 - y1 < 0.001) return undefined
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

export async function textLines(page, viewport) {
  const { items } = await page.getTextContent()
  const lines = []
  let current
  function finish() {
    if (current?.text.trim()) {
      const { text, left, top, right, bottom } = current
      lines.push({ text: text.trim().slice(0, 12000), bounds: bounds(left, top, right - left, bottom - top, viewport) })
    }
    current = undefined
  }
  for (const item of items) {
    if (!('str' in item)) continue
    const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5])
    const height = Math.max(1, item.height)
    if (current && (Math.abs(y - current.baseline) > Math.max(current.height, height) * 0.7 || x < current.left - 5)) finish()
    current ??= { text: '', left: x, right: x, top: y - height, bottom: y, baseline: y, height }
    const separator = x - current.right > 2 && !/\s$/.test(current.text) ? ' ' : ''
    current.text += separator + item.str.replaceAll('\0', '')
    current.right = Math.max(current.right, x + item.width)
    current.top = Math.min(current.top, y - height)
    current.bottom = Math.max(current.bottom, y)
    if (item.hasEOL) finish()
  }
  finish()
  return lines
}

export async function figureRegions(page, viewport) {
  const { fnArray, argsArray } = await page.getOperatorList()
  const stack = []
  const regions = []
  let matrix = viewport.transform
  for (let i = 0; i < fnArray.length && regions.length < 60; i++) {
    const fn = fnArray[i]
    const args = argsArray[i]
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin || fn === OPS.beginGroup) {
      stack.push(matrix)
      const local = fn === OPS.beginGroup ? args?.[0]?.matrix : fn === OPS.paintFormXObjectBegin ? args?.[0] : null
      if (local) matrix = Util.transform(matrix, local)
    } else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd || fn === OPS.endGroup) {
      matrix = stack.pop() ?? viewport.transform
    } else if (fn === OPS.transform) {
      matrix = Util.transform(matrix, args)
    } else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) {
      const [a, b, c, d, e, f] = matrix
      const xs = [e, a + e, c + e, a + c + e]
      const ys = [f, b + f, d + f, b + d + f]
      const left = Math.min(...xs), top = Math.min(...ys)
      const region = bounds(left, top, Math.max(...xs) - left, Math.max(...ys) - top, viewport)
      if (region && region.w > .06 && region.h > .045 && region.w * region.h < .82 &&
        !regions.some(previous => ['x', 'y', 'w', 'h'].every(key => Math.abs(previous[key] - region[key]) < .012))) {
        regions.push(region)
      }
    }
  }
  return regions
}

export function reconstruct(number, lines, regions) {
  const blocks = lines.map(line => ({ ...line, kind: blockKind(line.text), id: randomUUID(), page: number }))
  for (const region of regions) {
    const caption = blocks.find(block => block.bounds && /^fig(?:ure)?\.?\s+\d/i.test(block.text) &&
      block.bounds.y >= region.y + region.h - .01 && block.bounds.y - region.y - region.h < .075 &&
      block.bounds.x < region.x + region.w && block.bounds.x + block.bounds.w > region.x)
    const figure = { id: randomUUID(), page: number, kind: 'FIGURE', bounds: region, text: caption?.text ?? '' }
    if (caption) blocks.splice(blocks.indexOf(caption), 1, figure)
    else {
      const after = blocks.findIndex(block => block.bounds && block.bounds.y >= region.y + region.h)
      blocks.splice(after < 0 ? blocks.length : after, 0, figure)
    }
  }
  return blocks
}
