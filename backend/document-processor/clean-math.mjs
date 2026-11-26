export function cleanMath(source) {
  const text = source.replace(/[\u00AD\u200B\u2060\uFEFF]/g, '').replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\\[ \t]+(?=(?:[dt]?frac|sqrt|begin|end)\b)/g, '\\').trim()
  let depth = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === '\\' && /[{}\\]/.test(text[index + 1] ?? '')) index++
    else if (char === '{') depth++
    else if (char === '}' && --depth < 0) return text
  }
  return depth <= 8 && !text.endsWith('\\') ? text + '}'.repeat(depth) : text
}
