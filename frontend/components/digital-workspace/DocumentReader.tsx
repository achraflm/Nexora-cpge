'use client'

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { MathFormula } from '@/components/MathFormula'
import { lineBounds, readingSections, type ReadingLine } from '@/lib/document-lines'
import { pageImage, type SourcePage, type Version } from '@/lib/digital-workspace'
import { needsRecognitionReview, type Bounds, type DigitalBlock } from '../../../shared/digitization/contracts'

const hierarchy: Partial<Record<DigitalBlock['kind'], number>> = {
  TITLE: 0, SECTION: 0, PROBLEM: 0, PART: 1, QUESTION: 2, SUBQUESTION: 3,
}
const typeLabel = { DEFINITION: 'Définition', THEOREM: 'Théorème', PROOF: 'Preuve' }
const matchText = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr')

export function FigureCrop({ id, page, bounds, caption, alt }: { id: string; page: SourcePage; bounds: Bounds; caption: string; alt?: string }) {
  const style: CSSProperties = { aspectRatio: page.width * bounds.w / (page.height * bounds.h) }
  return <figure className="dw-figure">
    <div className="dw-crop" style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pageImage(id, page.number)} alt={alt || caption || `Figure de la page ${page.number}`} loading="lazy" decoding="async"
        style={{ width: 100 / bounds.w + '%', left: -100 * bounds.x / bounds.w + '%', top: -100 * bounds.y / bounds.h + '%' }} />
    </div>
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
}

export function SourcePreview({ id, page, zoom, bounds }: { id: string; page: SourcePage; zoom: number; bounds?: Bounds }) {
  const scroll = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!bounds || !scroll.current || !surface.current) return
    const { clientWidth: width, clientHeight: height } = scroll.current
    scroll.current.scrollTo({
      left: (bounds.x + bounds.w / 2) * surface.current.clientWidth - width / 2,
      top: (bounds.y + bounds.h / 2) * surface.current.clientHeight - height / 2,
    })
  }, [bounds, zoom, page.number])
  return <div className="dw-preview-scroll" ref={scroll}>
    <div className="dw-preview" ref={surface} style={{ width: zoom + '%', aspectRatio: page.width / page.height }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pageImage(id, page.number)} alt={`Page originale ${page.number}`} width={page.width} height={page.height} decoding="async" />
      {bounds && <div className="dw-highlight" aria-hidden="true" style={{
        top: bounds.y * 100 + '%', left: bounds.x * 100 + '%', width: bounds.w * 100 + '%', height: bounds.h * 100 + '%',
      }} />}
    </div>
  </div>
}

export function RenderedBlock({ id, block, page, select, active, draft, showDraftFormulas, inline = block.layout?.inline }: {
  id: string; block: DigitalBlock; page?: SourcePage; select?: (id: string) => void; active?: boolean; inline?: boolean
  draft?: boolean; showDraftFormulas?: boolean
}) {
  let content
  const level = hierarchy[block.kind]
  if (level !== undefined) {
    const Heading = level === 0 ? 'h2' : level === 1 ? 'h3' : level === 2 ? 'h4' : 'h5'
    content = <Heading>{block.text}</Heading>
  } else if (block.kind === 'EQUATION' && draft && !showDraftFormulas && needsRecognitionReview(block)) {
    content = <>
      <span className="dw-muted">Formule à vérifier.</span>
      {!inline && page && block.bounds && <FigureCrop id={id} page={page} bounds={block.bounds} caption="" alt={`Zone de la formule sur la page ${page.number}`} />}
    </>
  } else if (block.kind === 'EQUATION') {
    content = <MathFormula math={block.text} block={!inline} invalidFallback={<>
      <span className="dw-muted">Formule à corriger.</span>
      {!inline && page && block.bounds && <FigureCrop id={id} page={page} bounds={block.bounds} caption="" />}
    </>} />
  } else if (block.kind === 'FIGURE' && block.bounds && page) {
    content = <FigureCrop id={id} page={page} caption={block.text} bounds={block.bounds} />
  } else if (block.kind === 'TABLE') {
    const rows = block.text.split('\n').filter(row => row.trim()).map(row => row.split('|'))
    content = <div className="dw-table"><table><tbody>{rows.map((cells, index) =>
      <tr key={index}>{cells.map((cell, cellIndex) => <td key={cellIndex}>{cell.trim()}</td>)}</tr>
    )}</tbody></table></div>
  } else {
    const label = typeLabel[block.kind as keyof typeof typeLabel]
    const Text = inline ? 'span' : 'p'
    content = <Text>{label && !matchText(block.text).startsWith(matchText(label)) && <strong>{label} · </strong>}{block.text}</Text>
  }
  const Container = inline ? 'span' : 'section'
  return <Container id={'block-' + block.id} aria-current={active ? 'true' : undefined}
    className={(select || draft) && needsRecognitionReview(block) ? 'dw-region-low' : undefined}>
    {select && <button type="button" className="dw-region-select" aria-pressed={Boolean(active)}
      onClick={() => select(block.id)} aria-label={`Comparer la zone ${block.layout?.line ?? ''} ${block.kind === 'EQUATION' ? 'de la formule' : ''}`}>↔</button>}
    {content}
  </Container>
}

export function PageRegions({ id, page, blocks, select, selected, linear, activeLine, selectLine, draft, showDraftFormulas }: {
  id: string; page?: SourcePage; blocks: readonly DigitalBlock[]; select?: (id: string) => void; selected?: string
  linear?: boolean; activeLine?: string; selectLine?: (id: string) => void; draft?: boolean; showDraftFormulas?: boolean
}) {
  function renderLine(line: ReadingLine) {
    const first = line.blocks[0]
    const inline = line.blocks.length > 1 || (Boolean(first.layout?.inline) && (first.kind === 'TEXT' || first.kind === 'EQUATION'))
    return <div key={line.id} data-reading-line={line.id} data-active={activeLine === line.id || undefined}
      className={'dw-reading-line' + (selectLine ? ' dw-reading-line-action' : '')}>
      {selectLine && <button className="dw-line-index" type="button" aria-label={`Suivre la ligne ${line.number}`}
        aria-pressed={activeLine === line.id} onClick={() => selectLine(line.id)}>{line.number}</button>}
      <div className={inline ? 'dw-inline-regions' : undefined}>
        {line.blocks.map((block, index) => <Fragment key={block.id}>
          {index > 0 && ' '}
          <RenderedBlock id={id} block={block} page={page} inline={inline} select={select} active={selected === block.id}
            draft={draft} showDraftFormulas={showDraftFormulas} />
        </Fragment>)}
      </div>
    </div>
  }
  return readingSections(blocks).map(section => {
    if (linear || section.columns.length === 1) return <div key={section.id}>{section.columns.flat().map(renderLine)}</div>
    return <div className={'dw-page-columns' + (section.separator ? ' dw-column-rule' : '')} key={section.id} aria-label="Section à deux colonnes">
      {section.columns.map((column, index) => <div key={index}>{column.map(renderLine)}</div>)}
    </div>
  })
}

export function ReadingPane({ id, page, blocks, compareZoom, textZoom, draft, showDraftFormulas, followLines }: {
  id: string; page?: SourcePage; blocks: readonly DigitalBlock[]; compareZoom?: number; textZoom?: number
  draft?: boolean; showDraftFormulas?: boolean; followLines?: boolean
}) {
  const [linear, setLinear] = useState(true)
  const [follow, setFollow] = useState(false)
  const [selection, setSelection] = useState<string>()
  const reader = useRef<HTMLDivElement>(null)
  const sections = useMemo(() => readingSections(blocks), [blocks])
  const lines = sections.flatMap(section => section.columns.flat())
  const compare = page && compareZoom !== undefined
  const active = (followLines ?? follow) || compare ? Math.max(0, lines.findIndex(line => line.id === selection)) : -1
  const selected = lines[active]
  const hasColumns = sections.some(section => section.columns.length > 1)

  function selectLine(line: string) {
    setSelection(line)
    const row = reader.current?.querySelector(`[data-reading-line="${CSS.escape(line)}"]`)
    row?.scrollIntoView({ block: 'nearest' })
  }

  return <div className="dw-reading-pane">
    {lines.length > 0 && (followLines === undefined ? hasColumns || lines.length > 1 : !!selected && lines.length > 1) && <div className="dw-reading-tools" aria-label="Options de lecture">
      {followLines === undefined && hasColumns && <div className="dw-reading-switch" role="group" aria-label="Présentation">
        <button type="button" aria-pressed={linear} onClick={() => setLinear(true)}>Ligne par ligne</button>
        <button type="button" aria-pressed={!linear} onClick={() => setLinear(false)}>Mise en page</button>
      </div>}
      {followLines === undefined && !compare && lines.length > 1 && <button type="button" className="dw-button" aria-pressed={follow} onClick={() => setFollow(value => !value)}>Suivre les lignes</button>}
      {selected && lines.length > 1 && <div className="dw-actions" aria-label="Navigation par ligne">
        <button type="button" className="dw-button" aria-label="Ligne précédente" disabled={active === 0} onClick={() => selectLine(lines[active - 1].id)}>↑</button>
        <span aria-live="polite">Ligne {selected.number} / {lines.length}</span>
        <button type="button" className="dw-button" aria-label="Ligne suivante" disabled={active === lines.length - 1} onClick={() => selectLine(lines[active + 1].id)}>↓</button>
      </div>}
    </div>}
    <div className={compare ? 'dw-columns' : undefined}>
      {compare && <section aria-label="Page originale"><SourcePreview id={id} page={page} zoom={compareZoom} bounds={lineBounds(selected)} /></section>}
      <div ref={reader} className="dw-paper dw-reading-body" aria-label="Transcription" style={textZoom ? { fontSize: textZoom + '%' } : undefined}>
        <PageRegions id={id} page={page} blocks={blocks} linear={linear} activeLine={selected?.id} selectLine={selected ? selectLine : undefined}
          draft={draft} showDraftFormulas={showDraftFormulas} />
        {!lines.length && <p className="dw-muted">Aucun bloc transcrit pour cette page.</p>}
      </div>
    </div>
  </div>
}

export function DocumentReader({ id, pages, version, page, setPage, zoom }: {
  id: string; pages: SourcePage[]; version: Version; page: SourcePage; setPage: (page: number) => void; zoom: number
}) {
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState<string>()
  const toc = version.blocks.filter(block => hierarchy[block.kind] !== undefined && block.text.trim())
  const search = matchText(query.trim())
  const hits = useMemo(() => search ? version.blocks.filter(block => matchText(block.text).includes(search)) : [], [search, version.blocks])
  useEffect(() => {
    if (target) window.document.getElementById('block-' + target)?.scrollIntoView({ block: 'start' })
  }, [target, page.number])
  function navigate(block: DigitalBlock) {
    if (target === block.id && page.number === block.page) window.document.getElementById('block-' + block.id)?.scrollIntoView({ block: 'start' })
    else { setTarget(block.id); setPage(block.page) }
  }
  const blocks = version.blocks.filter(block => block.page === page.number)
  return <div className="dw-reader">
    <aside className="dw-panel dw-stack">
      <label className="dw-field">Rechercher dans la version<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label className="dw-field">Page source<select value={page.number} onChange={event => { setTarget(undefined); setPage(Number(event.target.value)) }}>
        {pages.map(source => <option key={source.number} value={source.number}>Page {source.number}</option>)}
      </select></label>
      <nav className="dw-toc" aria-label={search ? 'Résultats' : 'Sommaire'}>
        <h2>{search ? `${hits.length} résultat(s)` : 'Sommaire'}</h2>
        {(search ? hits : toc).map(block => <button key={block.id} onClick={() => navigate(block)}
          style={{ paddingInlineStart: (search ? 0 : hierarchy[block.kind] ?? 0) * 10 + 8 }}>
          {block.kind === 'EQUATION' ? 'Formule' : block.text.slice(0, 120)} <small>p. {block.page}</small>
        </button>)}
        {!search && !toc.length && <p className="dw-muted">Les pages sont disponibles dans le sélecteur.</p>}
      </nav>
    </aside>
    <article className="dw-panel" aria-label={`Transcription de la page ${page.number}`}>
      <ReadingPane id={id} page={page} blocks={blocks} textZoom={zoom} draft={version.kind !== 'VALIDATED'} showDraftFormulas />
    </article>
  </div>
}
