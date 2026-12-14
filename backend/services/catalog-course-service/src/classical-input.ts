import { z } from 'zod'
import { problemInput, progressInput, stages, subjects } from './classical-policy'

export const classicalId = z.uuid()
export const documentKind = z.enum(['statement', 'correction'])
export const classicalFilters = z.strictObject({
  subject: z.enum(subjects).optional(), level: z.enum(['SUP', 'SPE']).optional(),
  track: z.enum(['MP', 'PSI', 'PC', 'TSI']).optional(), chapter: z.string().max(200).optional(),
  difficulty: problemInput.shape.difficulty.optional(), type: problemInput.shape.problemType.optional(),
  q: z.string().max(200).optional(), correction: z.enum(['available', 'unavailable', 'pending']).optional(),
  personal: z.enum(['favorite', 'saved', 'started']).optional(), state: z.enum(stages).optional(),
})
export const editProblemInput = z.strictObject({ revision: z.number().int(), problem: problemInput })
export const reviewProblemInput = z.strictObject({ revision: z.number().int(), state: z.enum(stages), note: z.string().trim().min(10).max(4000) })

export type ClassicalFilters = z.infer<typeof classicalFilters>
export type ClassicalDocumentKind = z.infer<typeof documentKind>
export type ProblemEdit = z.infer<typeof editProblemInput>
export type ProblemReview = z.infer<typeof reviewProblemInput>
export type ProblemProgress = z.infer<typeof progressInput>
