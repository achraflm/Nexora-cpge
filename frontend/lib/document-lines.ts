import type { Bounds, DigitalBlock } from '../../shared/digitization/contracts'

export type ReadingLine = { id: string; number: number; blocks: DigitalBlock[] }

const flowsOnLine = (block: DigitalBlock) => block.kind === 'TEXT' || (block.kind === 'EQUATION' && block.layout?.inline)

export function readingSections(blocks: readonly DigitalBlock[]) {
  const sections: { id: string; blocks: DigitalBlock[] }[] = []
  for (const block of blocks) {
    const id = block.layout ? `${block.page}:${block.layout.section}` : block.id
    const previous = sections.at(-1)
    if (previous?.id === id) previous.blocks.push(block)
    else sections.push({ id, blocks: [block] })
  }
  let number = 0
  return sections.map(section => {
    const split = section.blocks.some(block => block.layout?.column === 2)
    const columns = split
      ? [section.blocks.filter(block => block.layout?.column !== 2), section.blocks.filter(block => block.layout?.column === 2)]
      : [section.blocks]
    return {
      id: section.blocks[0].id,
      separator: section.blocks.some(block => block.layout?.separator),
      columns: columns.map(column => {
        const lines: ReadingLine[] = []
        for (const block of column) {
          const last = lines.at(-1)
          const previous = last?.blocks.at(-1)
          if (last && previous && block.layout && block.layout.line === previous.layout?.line &&
              flowsOnLine(previous) && flowsOnLine(block)) last.blocks.push(block)
          else lines.push({ id: block.id, number: ++number, blocks: [block] })
        }
        return lines
      }),
    }
  })
}

export function lineBounds(line?: ReadingLine): Bounds | undefined {
  const regions = line?.blocks.flatMap(block => block.bounds ? [block.bounds] : []) ?? []
  if (!regions.length) return
  const x = Math.min(...regions.map(box => box.x))
  const y = Math.min(...regions.map(box => box.y))
  return { x, y, w: Math.max(...regions.map(box => box.x + box.w)) - x, h: Math.max(...regions.map(box => box.y + box.h)) - y }
}
