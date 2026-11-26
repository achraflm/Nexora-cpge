import assert from 'node:assert/strict'
import { test } from 'node:test'
import { initialSheetBlocks, insertSheetBlock, moveSheetBlock } from '../lib/pochette-flow'

test('migrates legacy notes and documents and allows interleaving', () => {
  const blocks = initialSheetBlocks({ id: 'sheet', contentMarkdown: 'Note initiale', latexFormulas: ['x^2'] },
    ['a', 'b'])
  assert.deepEqual(blocks.map(block => block.kind), ['markdown', 'document', 'document'])
  const note = { id: 'note', kind: 'markdown' as const, markdown: 'Nouvelle note' }
  const ordered = insertSheetBlock(blocks, note, 'a')
  assert.deepEqual(ordered.map(block => block.id), ['sheet-note', 'a', 'note', 'b'])
  assert.deepEqual(moveSheetBlock(ordered, 'note', 1).map(block => block.id), ['sheet-note', 'a', 'b', 'note'])
})

test('retains the saved order on reload', () => {
  const blocks = [{ id: 'b', kind: 'document' as const }, { id: 'a', kind: 'document' as const }]
  assert.deepEqual(initialSheetBlocks({ id: 'sheet', contentMarkdown: 'Legacy text', blocks }, ['a', 'b']), blocks)
})
