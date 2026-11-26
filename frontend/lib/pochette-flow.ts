export type MarkdownBlock = { id: string; kind: 'markdown'; markdown: string }
export type DocumentBlock = { id: string; kind: 'document' }
export type SheetBlock = MarkdownBlock | DocumentBlock

export function initialSheetBlocks(sheet: {
  id: string; blocks?: SheetBlock[]; contentMarkdown?: string; latexFormulas?: string[]
}, documents: readonly string[]): SheetBlock[] {
  const markdown = [sheet.contentMarkdown?.trim(), ...(sheet.latexFormulas ?? []).map(formula => '$$\n' + formula + '\n$$')]
    .filter(Boolean).join('\n\n')
  const saved = sheet.blocks ?? (markdown ? [{ id: sheet.id + '-note', kind: 'markdown' as const, markdown }] : [])
  const known = new Set(saved.map(block => block.id))
  return [...saved, ...documents.filter(id => !known.has(id)).map(id => ({ id, kind: 'document' as const }))]
}

export function insertSheetBlock(blocks: SheetBlock[], block: SheetBlock, after?: string): SheetBlock[] {
  const index = after === undefined ? blocks.length - 1 : blocks.findIndex(item => item.id === after)
  const at = index < 0 ? blocks.length : index + 1
  return [...blocks.slice(0, at), block, ...blocks.slice(at)]
}

export function moveSheetBlock(blocks: SheetBlock[], id: string, direction: -1 | 1): SheetBlock[] {
  const index = blocks.findIndex(block => block.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= blocks.length) return blocks
  const moved = blocks.slice()
  moved[index] = blocks[target]
  moved[target] = blocks[index]
  return moved
}
