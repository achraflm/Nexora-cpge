import { closesCodeFence, openingCodeFence } from '../../backend/document-processor/pochette-markdown.mjs'

const backtick = '\x60'
const keywords = new Set(
  'and as async await break case catch class const continue def default do else enum except export extends false finally for from function if import in interface is lambda let new None not null or pass private protected public raise return static struct super switch this throw true try type typeof undefined var void while with yield False True'.split(' '),
)
const types = new Set('bool boolean byte char double float int long number short string String unsigned'.split(' '))
const tokens = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\x60(?:\\.|[^\x60\\])*\x60?|\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b|[A-Za-z_$][\w$]*(?=[ \t]*\()|[A-Za-z_$][\w$]*|[+\-*/%=<>!&|^~?:]+/g

export type CodeToken = {
  text: string
  kind?: 'comment' | 'string' | 'keyword' | 'number' | 'type' | 'call' | 'operator' | 'fence'
}

export function highlightCode(code: string, language = ''): CodeToken[] {
  if (['text', 'txt', 'plain', 'plaintext'].includes(language)) return [{ text: code }]
  const result: CodeToken[] = []
  let offset = 0
  for (const match of code.matchAll(tokens)) {
    const text = match[0]
    const start = match.index
    if (start > offset) result.push({ text: code.slice(offset, start) })
    offset = start + text.length
    let kind: CodeToken['kind']
    if (/^#\s*(include|define|pragma|ifn?def|endif)\b/.test(text)) kind = 'keyword'
    else if (/^(?:\/\/|\/\*|#)/.test(text)) kind = 'comment'
    else if (/^["'\x60]/.test(text)) kind = 'string'
    else if (/^\d/.test(text)) kind = 'number'
    else if (keywords.has(text)) kind = 'keyword'
    else if (types.has(text)) kind = 'type'
    else if (/^[+\-*/%=<>!&|^~?:]/.test(text)) kind = 'operator'
    else if (/^[ \t]*\(/.test(code.slice(offset))) kind = 'call'
    result.push({ text, kind })
  }
  if (offset < code.length) result.push({ text: code.slice(offset) })
  return result
}

export function highlightNoteSource(source: string): CodeToken[] {
  const result: CodeToken[] = []
  let fence: ReturnType<typeof openingCodeFence> = null
  let code = ''
  for (const line of source.split(/(?<=\n)/)) {
    if (fence) {
      if (closesCodeFence(line, fence.length)) {
        result.push(...highlightCode(code, fence.language), { text: line, kind: 'fence' })
        fence = null
        code = ''
      } else code += line
      continue
    }
    fence = openingCodeFence(line.replace(/\n$/, ''))
    result.push({ text: line, kind: fence ? 'fence' : undefined })
  }
  if (fence) result.push(...highlightCode(code, fence.language))
  return result
}

export function fencedCodeInsertion(draft: string, start: number, end: number) {
  const code = draft.slice(start, end)
  const fenceLength = Array.from(code.matchAll(/\x60{3,}/g)).reduce((length, match) => Math.max(length, match[0].length + 1), 3)
  const fence = backtick.repeat(fenceLength)
  const from = start > 0 && draft[start - 1] !== '\n' ? '\n' : ''
  const to = end < draft.length && draft[end] !== '\n' ? '\n' : ''
  const opening = from + fence + '\n'
  const closing = (code.endsWith('\n') ? '' : '\n') + fence + to
  return { text: opening + code + closing, offset: opening.length, length: code.length }
}
