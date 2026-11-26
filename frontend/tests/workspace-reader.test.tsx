import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { DocumentReader, PageRegions, ReadingPane, RenderedBlock } from '../components/digital-workspace/DocumentReader'
import { ReviewEditor } from '../components/digital-workspace/ReviewEditor'
import { lineBounds, readingSections } from '../lib/document-lines'
import { digitizationHref, readLaunchContext } from '../lib/digital-workspace'
import { folderSuggestion, type DigitalBlock } from '../../shared/digitization/contracts'

test('learners keep their academic IDs when launching digitization', () => {
  const href = digitizationHref({ kind: 'TD_SUBMISSION', title: 'Ensembles — TD 02', subject: 'MATH', tdRef: 'exercise/2' })
  const query = Object.fromEntries(new URL(href, 'http://localhost').searchParams)
  assert.equal(readLaunchContext(query)?.tdRef, 'exercise/2')
  assert.equal(folderSuggestion('TD_SUBMISSION', query.title, 'MATH'), 'Mathématiques — Ensembles — TD 02 — Ma réponse au TD')
})

test('a split handwritten section retains its columns and inline formula', () => {
  const left = { section: 2, column: 1 as const, line: 1, inline: true }
  const blocks: DigitalBlock[] = [
    { id: 'first', page: 1, kind: 'TEXT', text: 'Posons', layout: left },
    { id: 'subscript', page: 1, kind: 'EQUATION', text: 'a_{1}^{2}', layout: left },
    { id: 'right', page: 1, kind: 'TEXT', text: 'Colonne droite', layout: { section: 2, column: 2, line: 1 } },
  ]
  const html = renderToStaticMarkup(<PageRegions id="doc" blocks={blocks} />)
  assert.match(html, /class="dw-page-columns"/)
  assert.match(html, /class="dw-inline-regions"/)
  assert.match(html, /<msubsup>/)
  assert.doesNotMatch(html, /katex-display/)
  assert.ok(html.indexOf('Posons') < html.indexOf('Colonne droite'))
})

test('continuous reading joins text fragments and follows the full line on the source', () => {
  const layout = { section: 1, column: 1 as const, line: 1 }
  const blocks: DigitalBlock[] = [
    { id: 'a', page: 1, kind: 'TEXT', text: 'Premier', layout, bounds: { x: .125, y: .25, w: .125, h: .125 } },
    { id: 'b', page: 1, kind: 'TEXT', text: 'fragment', layout, bounds: { x: .25, y: .25, w: .125, h: .125 } },
    { id: 'c', page: 1, kind: 'TEXT', text: 'Deuxième colonne', layout: { ...layout, column: 2 } },
  ]
  const [section] = readingSections(blocks)
  assert.deepEqual(section.columns.map(column => column.length), [1, 1])
  assert.deepEqual(lineBounds(section.columns[0][0]), { x: .125, y: .25, w: .25, h: .125 })
  const page = { number: 1, width: 1200, height: 1600 }
  const html = renderToStaticMarkup(<ReadingPane id="scan" page={page} blocks={blocks} compareZoom={100} />)
  assert.match(html, /aria-pressed="true">Ligne par ligne/)
  assert.match(html, /Premier<\/span><\/span> <span id="block-b"><span>fragment/)
  assert.match(html, /aria-label="Ligne suivante"/)
  assert.match(html, /class="dw-highlight"/)
  assert.doesNotMatch(html, /class="dw-page-columns"/)
})

test('reader renders semantic sections, tables and a lazy private figure without confidence labels', () => {
  const page = { number: 2, width: 1200, height: 1700 }
  const blocks: DigitalBlock[] = [
    { id: 'heading', page: 2, kind: 'PROBLEM', text: 'Problème I' },
    { id: 'table', page: 2, kind: 'TABLE', text: 'a | b\nc | d', confidence: 0.6 },
    { id: 'equation', page: 2, kind: 'EQUATION', text: 'x^2', confidence: 0.52 },
    { id: 'raw-equation', page: 2, kind: 'EQUATION', text: '\\unknownSymbol', confidence: 0.45,
      bounds: { x: .2, y: .35, w: .45, h: .12 } },
    { id: 'figure', page: 2, kind: 'FIGURE', text: 'Figure 1', bounds: { x: 0.1, y: 0.2, w: 0.4, h: 0.5 } },
  ]
  const version = { number: 1, kind: 'VALIDATED' as const, engine: null, warnings: null, createdAt: '', blocks }
  const html = renderToStaticMarkup(<DocumentReader id="private-doc" page={page} pages={[page]} version={version} setPage={() => {}} zoom={100} />)
  assert.match(html, /Sommaire/)
  assert.match(html, /<h2>Problème I<\/h2>/)
  assert.match(html, /<table>/)
  assert.match(html, /class="katex-display"/)
  assert.match(html, /Formule à corriger/)
  assert.doesNotMatch(html, /\\unknownSymbol/)
  assert.doesNotMatch(html, /(?:60|52|45) %|[Àà] vérifier|dw-uncertain|katex-error/)
  assert.match(html, /loading="lazy"/)
  assert.match(html, /\/api\/digital-workspace\/documents\/private-doc\/pages\/2/)
  assert.match(renderToStaticMarkup(<RenderedBlock id="private-doc" page={page} block={{ ...blocks[0], text: '<script>' }} />), /&lt;script&gt;/)
})

test('an uncertain scan draft shows a source crop instead of an unverified formula', () => {
  const page = { number: 1, width: 800, height: 1200 }
  const flagged: DigitalBlock = {
    id: 'ambiguous', page: 1, kind: 'EQUATION', text: 'x^{99}', confidence: .79,
    bounds: { x: .1, y: .2, w: .5, h: .1 },
  }
  const html = renderToStaticMarkup(<ReadingPane id="scan" page={page} blocks={[flagged]} draft />)
  assert.match(html, /Formule à vérifier/)
  assert.match(html, /class="dw-crop"/)
  assert.doesNotMatch(html, /<msup>|99/)
  const suggested = renderToStaticMarkup(<ReadingPane id="scan" page={page} blocks={[flagged]} draft showDraftFormulas />)
  assert.match(suggested, /<msup>/)
  assert.match(suggested, /dw-region-low/)
})

test('the editor shows LaTeX alternatives alongside the matching source crop', () => {
  const version = { number: 2, kind: 'DRAFT' as const, engine: null, warnings: null, createdAt: '', blocks: [
    { id: 'math', page: 1, kind: 'EQUATION' as const, text: 'x^2', confidence: .79,
      alternatives: ['x^3', 'x^4'], bounds: { x: .1, y: .2, w: .5, h: .1 } },
  ] }
  const html = renderToStaticMarkup(<ReviewEditor id="doc" version={version} page={{ number: 1, width: 800, height: 1200 }}
    zoom={100} saved={() => {}} />)
  assert.match(html, /Autres lectures proposées/)
  assert.match(html, /Recadrage de la formule originale/)
  assert.equal((html.match(/>Utiliser</g) ?? []).length, 2)
  assert.match(html, /<textarea[^>]*>x\^2<\/textarea>/)
})
