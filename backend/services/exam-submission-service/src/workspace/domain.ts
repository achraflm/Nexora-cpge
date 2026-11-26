import { HttpError } from '@cnc/common'
import { z } from 'zod'
import {
  blockKinds, documentKinds, exportFormats, maxPages, workspaceSubjects, type DigitalBlock,
} from '../../../../../shared/digitization/contracts'

export const uuid = z.uuid()
const title = z.string().trim().min(1).max(240)
const description = z.string().trim().max(2000)
const reference = z.string().trim().min(1).max(500)
const clean = (value: string) => !value.includes('\0')
export const folderInput = z.strictObject({
  name: z.string().trim().min(1).max(120).refine(clean),
  description: description.refine(clean).default(''),
})
export const folderPatch = folderInput.omit({ description: true }).partial().extend({
  description: description.refine(clean).optional(), archived: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0)

const academicFields = {
  subject: z.enum(workspaceSubjects).nullable().optional(),
  level: z.enum(['SUP', 'SPE']).nullable().optional(),
  courseRef: reference.refine(clean).nullable().optional(),
  tdRef: reference.refine(clean).nullable().optional(),
  concoursRef: reference.refine(clean).nullable().optional(),
  problemRef: reference.refine(clean).nullable().optional(),
}

const metadata = z.strictObject({
  title: title.refine(clean), description: description.refine(clean).default(''),
  folderId: uuid.nullable().optional(), ...academicFields,
})
export const documentInput = metadata.extend({ kind: z.enum(documentKinds) })
export const documentPatch = metadata.omit({ description: true }).partial().extend({
  description: description.refine(clean).optional(),
}).refine(value => Object.keys(value).length > 0)
export const folderFilter = z.strictObject({ archived: z.enum(['true', 'false']).optional() })
export const documentFilter = z.strictObject({
  ...folderFilter.shape, q: z.string().trim().max(160).optional(),
  kind: z.enum(documentKinds).optional(), folderId: uuid.optional(),
  ...academicFields,
})

export const cropSchema = z.strictObject({
  x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  w: z.number().min(0.001).max(1), h: z.number().min(0.001).max(1),
}).refine(box => box.x + box.w <= 1.000000001 && box.y + box.h <= 1.000000001, 'Crop extends beyond its page.')

const blockSchema = z.strictObject({
  id: uuid, page: z.number().int().min(1).max(maxPages), kind: z.enum(blockKinds),
  text: z.string().max(12_000).refine(clean), bounds: cropSchema.optional(), confidence: z.number().min(0).max(1).optional(),
  alternatives: z.array(z.string().trim().min(1).max(4000).refine(clean)).max(2).optional(),
  layout: z.strictObject({
    section: z.number().int().min(1).max(1200), line: z.number().int().min(1).max(1200),
    column: z.union([z.literal(1), z.literal(2)]).optional(), inline: z.boolean().optional(), separator: z.boolean().optional(),
  }).optional(),
}).refine(block => block.kind !== 'FIGURE' || block.bounds !== undefined, 'A figure needs a crop.')
  .refine(block => !block.alternatives || block.kind === 'EQUATION', 'Only equations have alternative readings.')
export const blocksSchema = z.array(blockSchema).max(1200).superRefine((blocks, ctx) => {
  if (new Set(blocks.map(block => block.id)).size !== blocks.length) ctx.addIssue({ code: 'custom', message: 'Duplicate block IDs.' })
  if (blocks.some((block, index) => index > 0 && block.page < blocks[index - 1].page)) {
    ctx.addIssue({ code: 'custom', message: 'Blocks must follow source page order.' })
  }
  if (blocks.reduce((length, block) =>
    length + block.text.length + (block.alternatives?.reduce((size, text) => size + text.length, 0) ?? 0), 0) > 160_000) {
    ctx.addIssue({ code: 'custom', message: 'Transcription exceeds the text limit.' })
  }
  if (blocks.filter(block => block.kind === 'FIGURE').length > 80) ctx.addIssue({ code: 'custom', message: 'Too many figures.' })
})
export const versionInput = z.strictObject({
  base: z.number().int().positive(), validate: z.boolean(), blocks: blocksSchema, reviewed: z.boolean().optional(),
})
export const pageNumber = z.coerce.number().int().min(1).max(maxPages)
export const versionNumber = z.coerce.number().int().positive().max(60)
export const processingInput = z.union([
  z.strictObject({ action: z.literal('start'), provider: z.literal('cv') }),
  z.strictObject({ action: z.enum(['retry', 'cancel']) }),
])
export const extractionInput = z.strictObject({ blockId: uuid, folderId: uuid.nullable().optional() })
export const exportInput = z.strictObject({ format: z.enum(exportFormats) })

export function extractProblem(blocks: DigitalBlock[], blockId: string) {
  const start = blocks.findIndex(block => block.id === blockId && block.kind === 'PROBLEM')
  if (start < 0) throw new HttpError(404, 'Problem section not found.')
  const end = blocks.findIndex((block, index) => index > start && block.kind === 'PROBLEM')
  return blocks.slice(start, end < 0 ? blocks.length : end)
}

export function matchesJob(id: string, token: string, now = new Date()) {
  return { id, state: 'RUNNING' as const, token, leasedUntil: { gt: now } }
}
