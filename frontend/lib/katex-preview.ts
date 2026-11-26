import katex from 'katex'
import { cleanMath } from '../../backend/document-processor/clean-math.mjs'

const errorColor = '#b34d63'

export function renderMathPreview(source: string, displayMode: boolean) {
  const html = katex.renderToString(cleanMath(source), {
    displayMode, throwOnError: false, trust: false, strict: 'ignore', maxExpand: 200, maxSize: 20, errorColor,
  })
  // KaTeX uses an error span for parse errors and colors unknown commands inline.
  return { html, invalid: html.includes('class="katex-error"') || html.includes(errorColor) }
}
