'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { documentPath, workspaceWrite, type SourcePage, type Version } from '@/lib/digital-workspace'
import { blockKinds, needsRecognitionReview, type Bounds, type DigitalBlock } from '../../../shared/digitization/contracts'
import { FigureCrop, PageRegions, SourcePreview } from './DocumentReader'
import { MathFormula } from '../MathFormula'

const basicCrop: Bounds = { x: 0.2, y: 0.2, w: 0.6, h: 0.5 }
const labels: Record<DigitalBlock['kind'], string> = {
  TITLE: 'Titre', SECTION: 'Section', DEFINITION: 'Définition', THEOREM: 'Théorème', PROOF: 'Preuve',
  PROBLEM: 'Problème', PART: 'Partie', QUESTION: 'Question', SUBQUESTION: 'Sous-question',
  TEXT: 'Texte', EQUATION: 'Équation LaTeX', TABLE: 'Tableau', FIGURE: 'Figure',
}

function uncertaintyReason(block: DigitalBlock): string {
  if (block.alternatives?.length) return 'Désaccord entre modèles sur certains symboles ou indices manuscrits.'
  if (block.kind === 'EQUATION') return 'Symbole mathématique, indice ou exposant manuscrit à faible probabilité.'
  return 'Écriture manuscrite à confiance modérée.'
}

export function ReviewEditor({ id, version, page, zoom, saved, scan = false }: {
  id: string; version: Version; page: SourcePage; zoom: number; saved: (number: number) => void; scan?: boolean
}) {
  const [blocks, setBlocks] = useState(version.blocks)
  const [selected, setSelected] = useState<string>()
  const [dirty, setDirty] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const onPage = blocks.filter(block => block.page === page.number)
  const active = onPage.find(block => block.id === selected) ?? onPage[0]
  const requiresReview = blocks.some(needsRecognitionReview) || Boolean(version.warnings?.length)

  function change(patch: Partial<DigitalBlock>) {
    if (!active) return
    setBlocks(previous => previous.map(block => block.id === active.id
      ? { ...block, ...patch,
        confidence: patch.text !== undefined && patch.text !== block.text ? undefined : block.confidence }
      : block))
    setDirty(true)
  }
  function add(kind: 'TEXT' | 'FIGURE') {
    const block = {
      id: crypto.randomUUID(), page: page.number, text: '', kind, bounds: kind === 'FIGURE' ? basicCrop : undefined,
    } satisfies DigitalBlock
    setBlocks(previous => [...previous, block].sort((a, b) => a.page - b.page))
    setSelected(block.id)
    setDirty(true)
  }
  function move(step: number) {
    if (!active) return
    const index = blocks.findIndex(block => block.id === active.id)
    const next = [...blocks]
    if (next[index + step]?.page !== page.number) return
    const neighbor = next[index + step]
    next[index + step] = { ...active, layout: neighbor.layout }
    next[index] = { ...neighbor, layout: active.layout }
    setBlocks(next)
    setDirty(true)
  }
  async function save(validate: boolean) {
    setBusy(true)
    setError('')
    try {
      const result = await workspaceWrite<{ number: number }>(documentPath(id) + '/versions', 'POST', {
        base: version.number, blocks, validate, reviewed,
      })
      setDirty(false)
      saved(result.number)
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="dw-stack dw-review">
    {!scan && requiresReview && <label className="dw-actions">
      <input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} disabled={busy} />
      J’ai comparé les zones signalées à l’original.
    </label>}
    <div className="dw-actions">
      <button className="dw-button" onClick={() => void save(false)} disabled={!dirty || busy}>Enregistrer les corrections</button>
      {!scan && <button className="dw-button dw-primary" onClick={() => void save(true)} disabled={busy || (requiresReview && !reviewed)}>Valider cette version</button>}
      {dirty && <span role="status" className="dw-muted">Modifications en cours</span>}
    </div>
    {error && <p role="alert" className="dw-error">{error}</p>}
    <div className="dw-columns">
      <section className="dw-panel dw-stack">
        <h2>Original · page {page.number}</h2>
        <SourcePreview id={id} page={page} zoom={zoom} bounds={active?.bounds} />
      </section>
      <section className="dw-panel dw-stack">
        <div className="dw-between"><h2>Révision</h2><div className="dw-actions">
          <button className="dw-button" onClick={() => add('TEXT')} disabled={busy}><Plus size={15} /> Bloc</button>
          <button className="dw-button" onClick={() => add('FIGURE')} disabled={busy}><Plus size={15} /> Figure</button>
        </div></div>
        {onPage.length > 0 ? <>
          <label className="dw-field">Sélection du bloc<select value={active?.id ?? ''} onChange={event => setSelected(event.target.value)}>
            {onPage.map((block, index) => <option key={block.id} value={block.id}>
              {index + 1}. {labels[block.kind]}{needsRecognitionReview(block) ? ' · À vérifier' : ''} · {block.text.slice(0, 75)}
            </option>)}
          </select></label>
          {active && <fieldset className="dw-stack" disabled={busy}>
            {needsRecognitionReview(active) && <div className="dw-note space-y-1">
              <p>Vérifiez cette zone sur la page originale.</p>
              <p className="text-xs">
                {active.confidence !== undefined && <>Confiance : {Math.round(active.confidence * 100)} % · </>}
                Raison : {uncertaintyReason(active)}
              </p>
              {active.bounds && !active.alternatives?.length && <div className="max-h-48 overflow-auto pt-1">
                <FigureCrop id={id} page={page} bounds={active.bounds} caption="" alt="Recadrage de la zone originale" />
              </div>}
            </div>}
            {!needsRecognitionReview(active) && active.confidence !== undefined && <p className="dw-muted text-xs">
              Confiance : {Math.round(active.confidence * 100)} %
            </p>}
            <label className="dw-field">Type de bloc<select value={active.kind} onChange={event => {
              const kind = event.target.value as DigitalBlock['kind']
              change({ kind, alternatives: kind === 'EQUATION' ? active.alternatives : undefined,
                bounds: kind === 'FIGURE' ? active.bounds ?? basicCrop : active.bounds,
                layout: active.layout && { ...active.layout, inline: kind === 'TEXT' || kind === 'EQUATION' ? active.layout.inline : undefined } })
            }}>
              {blockKinds.map(kind => <option key={kind} value={kind}>{labels[kind]}</option>)}
            </select></label>
            <label className="dw-field">{active.kind === 'FIGURE' ? 'Légende ou question associée' : 'Contenu'}
              <textarea rows={5} value={active.text} maxLength={12000} onChange={event => change({ text: event.target.value })} />
            </label>
            {active.kind === 'TABLE' && <p className="dw-muted">Séparez les colonnes avec | et les lignes avec un saut de ligne.</p>}
            {active.kind === 'EQUATION' && <p className="dw-muted">Saisissez la formule LaTeX sans délimiteurs $.</p>}
            {active.kind === 'EQUATION' && Boolean(active.alternatives?.length) && <fieldset className="dw-stack">
              <legend className="text-sm font-semibold">Autres lectures proposées</legend>
              {active.bounds && <div className="max-h-48 overflow-auto">
                <FigureCrop id={id} page={page} bounds={active.bounds} caption="" alt="Recadrage de la formule originale" />
              </div>}
              {active.alternatives?.map(text => <button key={text} type="button"
                className="dw-button min-w-0 max-w-full flex-wrap justify-between"
                onClick={() => change({ text, alternatives: undefined })}>
                <span className="min-w-0 max-w-full overflow-x-auto"><MathFormula math={text} fallbackToText /></span>
                <span>Utiliser</span>
              </button>)}
            </fieldset>}
            {active.kind === 'FIGURE' && active.bounds && <div className="dw-coordinates">
              {([['x', 'Gauche'], ['y', 'Haut'], ['w', 'Largeur'], ['h', 'Hauteur']] as const).map(([key, label]) =>
                <label className="dw-field" key={key}>{label} (%)
                  <input type="number" step="0.1" min={key === 'x' || key === 'y' ? 0 : 0.1} max="100" value={Math.round(active.bounds![key] * 1000) / 10}
                    onChange={event => change({ bounds: { ...active.bounds!, [key]: Number(event.target.value) / 100 } })} />
                </label>)}
            </div>}
            <div className="dw-actions">
              <button className="dw-button" aria-label="Monter le bloc" onClick={() => move(-1)} disabled={onPage[0]?.id === active.id}><ArrowUp size={16} /></button>
              <button className="dw-button" aria-label="Descendre le bloc" onClick={() => move(1)} disabled={onPage.at(-1)?.id === active.id}><ArrowDown size={16} /></button>
              <button className="dw-button" onClick={() => { setBlocks(blocks.filter(block => block.id !== active.id)); setSelected(undefined); setDirty(true) }}><Trash2 size={16} /> Retirer le bloc</button>
            </div>
          </fieldset>}
        </> : <p className="dw-muted">Ajoutez un bloc de texte, une équation ou une figure à partir de l’original.</p>}
        {!!onPage.length && <div className="dw-paper" aria-label="Reconstruction de la page">
          <PageRegions id={id} page={page} blocks={onPage} select={setSelected} selected={active?.id} />
        </div>}
      </section>
    </div>
  </div>
}
