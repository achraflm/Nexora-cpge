import 'server-only'
import type { LatexTranscription } from './image-to-latex'
import { compileStudyWork } from './study-work-latex'
import { gateway } from './server-auth'
import { needsRecognitionReview, type DigitalBlock } from '../../shared/digitization/contracts'

const path = '/exams/workspace/recognition'

export async function photoOcrConfigured(accessToken: string) {
  const result = await gateway(path, { headers: { Authorization: 'Bearer ' + accessToken } })
  return result.ok && (await result.json()).photo === true
}

export async function readPhotoOcr(accessToken: string, image: Uint8Array, signal: AbortSignal): Promise<LatexTranscription> {
  const result = await gateway(path + '/photo', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'image/jpeg' },
    body: new Uint8Array(image),
    signal,
  }, 180_000)
  if (!result.ok) throw new Error('Photo transcription unavailable')
  const { blocks, warnings } = await result.json() as { blocks: DigitalBlock[]; warnings: string[] }
  let limited = warnings.length > 0
  const paragraphs = blocks.flatMap(block => {
    if (needsRecognitionReview(block)) limited = true
    if (block.kind === 'FIGURE') limited = true
    if (block.kind === 'EQUATION') {
      const math = '$$' + block.text + '$$'
      if (block.text.trim() && !block.text.includes('$') && compileStudyWork(math).valid) return [math]
      limited = true
      return ['[Formule illisible]']
    }
    const text = block.text.replace(/[\\$%]/g, char => char === '%' ? '％' : '\\' + char).trim()
    return text ? [text] : []
  })
  const latex = paragraphs.join('\n\n')
  if (!latex || paragraphs.every(text => text === '[Formule illisible]')) return { latex: '', status: 'unreadable' }
  return { latex, status: limited ? 'limited' : 'ok' }
}
