import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fencedCodeInsertion, highlightNoteSource } from '../lib/note-code.ts'
import { sheetMarkdown } from '../../backend/document-processor/pochette-markdown.mjs'

test('Code wraps a multiline selection once and preserves its indentation', () => {
  const code = 'int x = 5;\n  printf("%d", x);'
  const draft = 'Avant ' + code + ' Après'
  const start = 'Avant '.length
  const insertion = fencedCodeInsertion(draft, start, start + code.length)
  assert.equal(insertion.text.slice(insertion.offset, insertion.offset + insertion.length), code)
  const markdown = draft.slice(0, start) + insertion.text + draft.slice(start + code.length)
  assert.deepEqual(sheetMarkdown(markdown), [
    { kind: 'line', value: 'Avant' },
    { kind: 'code', value: code },
    { kind: 'line', value: 'Après' },
  ])
})

test('A longer fence keeps inner backticks literal and blank insertion leaves space to type', () => {
  const fence = '\x60\x60\x60'
  const code = 'a\n' + fence + '\nb'
  assert.deepEqual(sheetMarkdown(fencedCodeInsertion(code, 0, code.length).text), [{ kind: 'code', value: code }])
  const blank = fencedCodeInsertion('', 0, 0)
  assert.equal(blank.text, fence + '\n\n' + fence)
  assert.equal(blank.offset, 4)
  assert.equal(blank.length, 0)
})

test('Highlighting keeps the entire source and treats fenced code as literal text', () => {
  const fence = '\x60\x60\x60'
  const source = 'Note\n' + fence + 'c\nint x = 5; // commentaire\nprintf("x");\n' + fence + '\nSuite'
  const tokens = highlightNoteSource(source)
  assert.equal(tokens.map(token => token.text).join(''), source)
  assert.ok(tokens.some(token => token.kind === 'type' && token.text === 'int'))
  assert.ok(tokens.some(token => token.kind === 'number' && token.text === '5'))
  assert.ok(tokens.some(token => token.kind === 'comment' && token.text === '// commentaire'))
  assert.ok(tokens.some(token => token.kind === 'string' && token.text === '"x"'))
  assert.equal(sheetMarkdown(source)[1].language, 'c')
})
