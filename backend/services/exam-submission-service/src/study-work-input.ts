import { HttpError } from '@cnc/common'
import { z } from 'zod'
import { isStudyCorrectionUrl, studyWorkKinds } from '../../../../shared/academic/study-work'

export const studyWorkTarget = z.object({
  kind: z.enum(Object.keys(studyWorkKinds) as [keyof typeof studyWorkKinds, ...(keyof typeof studyWorkKinds)[]]),
  resourceId: z.string().trim().min(1).max(500).refine(value => !value.includes('\0')),
})
const correctionUrl = z.string().max(2000).refine(isStudyCorrectionUrl)
const shortText = z.string().trim().min(1).max(240).refine(value => !value.includes('\0'))
export const scanStudyWorkInput = studyWorkTarget.extend({
  title: shortText,
  correction: z.strictObject({
    links: z.array(z.strictObject({ label: shortText, url: correctionUrl })).max(80).optional(),
    exercises: z.array(z.strictObject({ title: shortText, steps: z.array(z.strictObject({
      stepTitle: z.string().max(500), content: z.string().max(30_000), math: z.string().max(4000).optional(),
    })).min(1).max(50) })).max(80).optional(),
  }).refine(correction => {
    const serialized = JSON.stringify(correction)
    return serialized.length <= 200_000 && !serialized.includes('\\u0000')
  }).optional(),
}).strict()
const workContent = z.object({
  latex: z.string().transform(value => value.replace(/\r\n?/g, '\n').trim())
    .pipe(z.string().max(130_000).refine(value => !value.includes('\0'))),
  title: z.string().trim().min(1).max(240).refine(value => !value.includes('\0')).optional(),
  transcriptionStatus: z.enum(['ok', 'partial', 'limited']).nullish().transform(value => value ?? null),
})
const imageLimit = 15 * 1024 * 1024
export const imageExtensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

function imageType(photo: Buffer) {
  if (photo.length < 16) return null
  if (photo.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (photo.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png'
  if (photo.toString('ascii', 0, 4) === 'RIFF' && photo.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

export async function parseStudyWorkDeposit(body: unknown, multipartContentType?: string) {
  if (!multipartContentType) {
    const content = workContent.parse(body)
    if (!content.latex) throw new HttpError(400, 'Copie manquante.')
    return content
  }
  if (!Buffer.isBuffer(body)) throw new HttpError(400, 'Copie manquante.')
  const form = await new Response(new Uint8Array(body), { headers: { 'Content-Type': multipartContentType } }).formData()
    .catch(() => { throw new HttpError(400, 'Le dépôt ne peut pas être lu.') })
  const content = workContent.parse({ latex: form.get('latex') ?? '', title: form.get('title') ?? undefined, transcriptionStatus: form.get('transcriptionStatus') })
  const image = form.get('photo')
  if (image === null) {
    if (!content.latex) throw new HttpError(400, 'Copie manquante.')
    return content
  }
  if (!(image instanceof File) || image.size === 0 || image.size > imageLimit) throw new HttpError(400, 'Photo absente ou trop volumineuse.')
  const photo = Buffer.from(await image.arrayBuffer())
  const photoType = imageType(photo)
  if (!photoType || photoType !== image.type) throw new HttpError(415, 'Format de photo non reconnu.')
  return { ...content, photo, photoType }
}

export type StudyWorkTarget = z.infer<typeof studyWorkTarget>
export type ScanStudyWorkInput = z.infer<typeof scanStudyWorkInput>
