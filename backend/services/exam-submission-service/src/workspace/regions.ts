import { needsRecognitionReview, type DigitalBlock } from '../../../../../shared/digitization/contracts'

export function regionIndex(blocks: readonly DigitalBlock[], validated: boolean) {
  const questions = new Map<string, string>()
  return blocks.map((block, index) => {
    const band = `${block.page}/${block.layout?.section ?? 0}/${block.layout?.column ?? 0}`
    const question = block.kind === 'QUESTION' || block.kind === 'SUBQUESTION'
    if (question) questions.set(band, block.id)
    if (['TITLE', 'SECTION', 'PROBLEM', 'PART'].includes(block.kind)) questions.delete(band)
    const status = validated ? 'VALIDATED'
      : block.kind === 'EQUATION' && !block.text.trim() ? 'UNREADABLE'
      : needsRecognitionReview(block) ? 'REVIEW'
      : block.kind === 'FIGURE' && block.bounds ? 'SOURCE_CROP'
      : block.confidence === undefined ? 'UNSCORED' : 'RECOGNIZED'
    return {
      id: block.id, page: block.page, kind: block.kind, readingOrder: index + 1, status,
      confidence: block.confidence ?? null, bounds: block.bounds ?? null,
      crop: block.bounds ? { page: block.page, bounds: block.bounds } : null,
      questionId: question ? null : questions.get(band) ?? null,
    }
  })
}
