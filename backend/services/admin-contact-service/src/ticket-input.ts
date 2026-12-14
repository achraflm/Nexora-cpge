import { z } from 'zod'

const category = z.enum(['ERRATUM', 'PEDAGOGICAL_QUESTION', 'TECHNICAL_ISSUE', 'TECHNICAL_PROBLEM', 'BOOK_SUGGESTION'])
const status = z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED'])
const content = z.string().trim().min(1).max(6000)

export const ticketIdInput = z.uuid()
export const createTicketInput = z.strictObject({
  title: z.string().trim().min(3).max(160),
  category,
  description: content,
  targetEntityRef: z.string().trim().min(1).max(180).optional(),
})
export const ticketFilters = z.strictObject({
  category: category.optional(), status: status.optional(), q: z.string().trim().max(160).optional(),
  studentId: ticketIdInput.optional(), date: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
export const messageCursorInput = z.strictObject({ before: ticketIdInput.optional() })
export const replyInput = z.strictObject({ text: content })
export const readThreadInput = z.strictObject({ through: ticketIdInput })
export const changeStatusInput = z.strictObject({ status })

export type CreateTicket = z.infer<typeof createTicketInput>
export type TicketFilters = z.infer<typeof ticketFilters>

export function normalizeCategory(value: z.infer<typeof category>) {
  return value === 'TECHNICAL_PROBLEM' ? 'TECHNICAL_ISSUE' : value
}
