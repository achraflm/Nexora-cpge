'use client'

import { Fragment, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Bold, Code, Eye, Heading2, Italic, List, Pencil } from 'lucide-react'
import { MathFormula } from './MathFormula'
import { fencedCodeInsertion, highlightCode, highlightNoteSource, type CodeToken } from '@/lib/note-code'
import { inlineMarkdown, sheetMarkdown } from '../../backend/document-processor/pochette-markdown.mjs'

const maxNoteLength = 32_000
const textTools = [
  { name: 'Gras', icon: Bold, syntax: '**texte**', shortcut: 'Control+B Meta+B' },
  { name: 'Italique', icon: Italic, syntax: '*texte*', shortcut: 'Control+I Meta+I' },
  { name: 'Titre', icon: Heading2, syntax: '## Titre' },
  { name: 'Liste', icon: List, syntax: '- Élément' },
  { name: 'Code', icon: Code, syntax: 'bloc multiligne' },
] as const
const formulas = [
  { name: 'Fraction', symbol: '\\frac{a}{b}', field: 'a' },
  { name: 'Intégrale', symbol: '\\int_{a}^{b} f(x)\\,dx', field: 'a' },
  { name: 'Racine', symbol: '\\sqrt{x}', field: 'x' },
  { name: 'Somme', symbol: '\\sum_{k=1}^{n} k', field: 'n' },
  { name: 'Puissance', symbol: 'x^{n}', field: 'n' },
] as const

function CodeText({ tokens }: { tokens: CodeToken[] }) {
  return tokens.map(({ text, kind }, index) => kind
    ? <span className={'sheet-code-' + kind} key={index}>{text}</span>
    : <Fragment key={index}>{text}</Fragment>)
}

export function NoteInline({ value }: { value: string }) {
  return inlineMarkdown(value).map((piece, index) => <Fragment key={index}>
    {piece.kind === 'math' ? <MathFormula math={piece.value} invalidFallback={<span className="sheet-invalid" title="Formule à corriger">{piece.value}</span>} />
      : piece.kind === 'bold' ? <strong><NoteInline value={piece.value} /></strong> : piece.kind === 'italic' ? <em><NoteInline value={piece.value} /></em>
        : piece.kind === 'code' ? <code className="sheet-inline-code"><CodeText tokens={highlightCode(piece.value)} /></code> : piece.value}
  </Fragment>)
}

export function NoteMarkdownContent({ lines }: { lines: ReturnType<typeof sheetMarkdown> }) {
  return lines.map((line, index) => line.kind === 'math' ? <MathFormula key={index} block math={line.value}
    invalidFallback={<p className="sheet-invalid">Formule à corriger · {line.value}</p>} />
    : line.kind === 'heading' ? <h4 key={index} className="sheet-block-title"><NoteInline value={line.value} /></h4>
      : line.kind === 'code' ? <pre className="sheet-code-block" key={index}><code><CodeText tokens={highlightCode(line.value, line.language)} /></code></pre>
        : <p key={index}>{line.kind === 'bullet' && '• '}<NoteInline value={line.value} /></p>)
}

export function NoteMarkdownEditor({ initialValue, save, cancel }: {
  initialValue: string
  save: (markdown: string) => void
  cancel: () => void
}) {
  const [draft, setDraft] = useState(initialValue)
  const [preview, setPreview] = useState(false)
  const [limitReached, setLimitReached] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const sourceLayer = useRef<HTMLPreElement>(null)
  const pendingSelection = useRef<{ start: number; end: number } | null>(null)
  const hintId = useId()
  const lines = useMemo(() => preview ? sheetMarkdown(draft) : [], [draft, preview])
  const sourceTokens = useMemo(() => highlightNoteSource(draft), [draft])

  function syncSourceScroll() {
    if (!input.current || !sourceLayer.current) return
    sourceLayer.current.scrollTop = input.current.scrollTop
    sourceLayer.current.scrollLeft = input.current.scrollLeft
  }

  useLayoutEffect(() => {
    syncSourceScroll()
    const range = pendingSelection.current
    if (!range || !input.current) return
    pendingSelection.current = null
    input.current.focus({ preventScroll: true })
    input.current.setSelectionRange(range.start, range.end)
  }, [draft, preview])

  function replace(start: number, end: number, text: string, selectAt: number, selectLength: number) {
    const next = draft.slice(0, start) + text + draft.slice(end)
    if (next.length > maxNoteLength) {
      setLimitReached(true)
      return
    }
    setLimitReached(false)
    const range = { start: start + selectAt, end: start + selectAt + selectLength }
    if (next === draft) {
      input.current?.focus({ preventScroll: true })
      input.current?.setSelectionRange(range.start, range.end)
      return
    }
    pendingSelection.current = range
    setDraft(next)
  }

  function format(name: typeof textTools[number]['name']) {
    if (!input.current) return
    const { selectionStart: start, selectionEnd: end } = input.current
    if (name === 'Code') {
      const insertion = fencedCodeInsertion(draft, start, end)
      replace(start, end, insertion.text, insertion.offset, insertion.length)
      return
    }
    if (name === 'Titre' || name === 'Liste') {
      const from = start === 0 ? 0 : draft.lastIndexOf('\n', start - 1) + 1
      const nextBreak = draft.indexOf('\n', end > start && draft[end - 1] === '\n' ? end - 1 : end)
      const to = nextBreak < 0 ? draft.length : nextBreak
      const prefix = name === 'Titre' ? '## ' : '- '
      const text = draft.slice(from, to)
      const placeholder = name === 'Titre' ? 'Titre' : 'Élément'
      const formatted = (text || placeholder).split('\n').map(line => line.startsWith(prefix) ? line : prefix + line).join('\n')
      replace(from, to, formatted, prefix.length, formatted.length - prefix.length)
      return
    }
    const marker = name === 'Gras' ? '**' : '*'
    const value = draft.slice(start, end) || 'texte'
    const formatted = value.split('\n').map(line => line.trim() ? marker + line + marker : line).join('\n')
    replace(start, end, formatted, marker.length, value.includes('\n') ? 0 : value.length)
  }

  function insertFormula(symbol: string, field?: string) {
    if (!input.current) return
    const { selectionStart: start, selectionEnd: end } = input.current
    if (field) {
      replace(start, end, '$' + symbol + '$', symbol.indexOf('{' + field + '}') + 2, field.length)
      return
    }
    const equation = draft.slice(start, end).trim() || symbol
    const before = start > 0 && draft[start - 1] !== '\n' ? '\n' : ''
    const after = end < draft.length && draft[end] !== '\n' ? '\n' : ''
    replace(start, end, before + '$$\n' + equation + '\n$$' + after, before.length + 3, equation.length)
  }

  return <form className="sheet-editor" onSubmit={event => { event.preventDefault(); save(draft) }}>
    <div className="sheet-note-composer">
      <div className="sheet-note-tabs" role="group" aria-label="Mode de la note">
        <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}><Pencil size={15} aria-hidden="true" /> Écrire</button>
        <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}><Eye size={16} aria-hidden="true" /> Aperçu</button>
      </div>
      <div hidden={preview}>
        <div className="sheet-note-controls">
          <div className="sheet-note-tools" role="group" aria-label="Mise en forme Markdown">
            <span className="sheet-note-label">Texte</span>
            {textTools.map(tool => (
              <button key={tool.name} type="button" title={tool.name + ' · ' + tool.syntax}
                aria-keyshortcuts={'shortcut' in tool ? tool.shortcut : undefined}
                onMouseDown={event => event.preventDefault()} onClick={() => format(tool.name)}>
                <tool.icon size={15} aria-hidden="true" /> {tool.name}
              </button>
            ))}
          </div>
          <div className="sheet-note-tools" role="group" aria-label="Modèles de formules LaTeX">
            <span className="sheet-note-label">Formules</span>
            {formulas.map(({ name, symbol, field }) => (
              <button key={name} type="button" title={name + ' · $' + symbol + '$'}
                onMouseDown={event => event.preventDefault()} onClick={() => insertFormula(symbol, field)}>
                <span className="sheet-note-symbol" aria-hidden="true"><MathFormula math={symbol} /></span>{name}
              </button>
            ))}
            <button type="button" aria-label="Formule en bloc" title="Formule sur une ligne à part"
              onMouseDown={event => event.preventDefault()} onClick={() => insertFormula('x = y')}>
              <span className="sheet-note-symbol" aria-hidden="true">$$</span> Bloc
            </button>
          </div>
        </div>
        <div className="sheet-note-source">
          <pre ref={sourceLayer} aria-hidden="true"><CodeText tokens={sourceTokens} />{'\n'}</pre>
          <textarea ref={input} aria-label="Note Markdown" aria-describedby={hintId} autoFocus rows={7} maxLength={maxNoteLength}
          spellCheck={false} autoCapitalize="off" onScroll={syncSourceScroll}
          value={draft} placeholder="Rédiger une note…" onChange={event => { setLimitReached(false); setDraft(event.target.value) }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
            const key = event.key.toLowerCase()
            if (key === 'b' || key === 'i') {
              event.preventDefault()
              format(key === 'b' ? 'Gras' : 'Italique')
            }
          }} />
        </div>
        <p className="sheet-note-hint" id={hintId}>
          <code>$…$</code> formule dans le texte <span aria-hidden="true">·</span> <code>$$…$$</code> formule sur une ligne à part
          <br /> <code>{'\x60\x60\x60'}</code> une ligne au début et à la fin du bloc de code
        </p>
        {limitReached && <p role="status" className="sheet-note-hint">Cette insertion dépasserait la limite de 32 000 caractères.</p>}
      </div>
      {preview && <div className="sheet-note-preview sheet-prose" aria-label="Aperçu de la note">
        {lines.length ? <NoteMarkdownContent lines={lines} /> : <p>La note est vide.</p>}
      </div>}
    </div>
    <div className="sheet-tools">
      <button type="submit" className="sheet-button sheet-primary">Enregistrer la note</button>
      <button type="button" className="sheet-button" onClick={cancel}>Annuler</button>
    </div>
  </form>
}
