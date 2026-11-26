/** @typedef {{ kind: 'text' | 'math' | 'bold' | 'italic' | 'code'; value: string }} Piece */
/** @typedef {{kind: 'heading' | 'line' | 'bullet' | 'code' | 'math'; value: string; level?: number; language?: string}} MarkdownLine */

export function openingCodeFence(line) {
  const match = /^\s*(\x60{3,})[ \t]*([^\s\x60]*)[^\x60]*$/.exec(line)
  return match ? { length: match[1].length, language: match[2].toLowerCase() } : null
}

export function closesCodeFence(line, fenceLength) {
  const closing = /^(\x60{3,})$/.exec(line.trim())
  return Boolean(closing && closing[1].length >= fenceLength)
}

/** @returns {Piece[]} */
export function inlineMarkdown(source) {
  const tokens = /(?<!\\)\$(?!\$)((?:\\.|[^$\\\n])+?)\$|\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*|(?<!\*)\*([^*\n]+)\*(?!\*)/g
  const pieces = []
  let start = 0
  const plain = text => text.replace(/\\\$/g, '$')
  for (const match of source.matchAll(tokens)) {
    if (match.index > start) pieces.push({ kind: 'text', value: plain(source.slice(start, match.index)) })
    const [, math, code, bold, italic] = match
    if (math) pieces.push({ kind: 'math', value: math.trim() })
    else if (code) pieces.push({ kind: 'code', value: code })
    else if (bold) pieces.push({ kind: 'bold', value: bold })
    else if (italic) pieces.push({ kind: 'italic', value: italic })
    start = match.index + match[0].length
  }
  if (start < source.length) pieces.push({ kind: 'text', value: plain(source.slice(start)) })
  return pieces
}

/** @returns {MarkdownLine[]} */
export function sheetMarkdown(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n')
  const content = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const fence = openingCodeFence(line)
    if (fence) {
      const code = []
      while (++i < lines.length && !closesCodeFence(lines[i], fence.length)) code.push(lines[i])
      content.push({ kind: 'code', value: code.join('\n'), ...(fence.language && { language: fence.language }) })
    } else if (line.startsWith('$$')) {
      const closing = lines.findIndex((row, index) => index > i && row.trim() === '$$')
      if (line.length > 4 && line.endsWith('$$')) content.push({ kind: 'math', value: line.slice(2, -2).trim() })
      else if (closing >= 0) {
        content.push({ kind: 'math', value: [line.slice(2), ...lines.slice(i+1, closing)].join('\n').trim() })
        i = closing
      } else content.push({ kind: 'line', value: line })
    } else {
      const heading = /^(#{1,6})\s+(.+)$/.exec(line)
      const bullet = /^[-*+]\s+(.+)$/.exec(line)
      if (heading) content.push({ kind: 'heading', value: heading[2], level: heading[1].length })
      else if (bullet) content.push({ kind: 'bullet', value: bullet[1] })
      else content.push({ kind: 'line', value: line })
    }
  }
  return content
}
