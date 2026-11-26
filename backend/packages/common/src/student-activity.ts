import type { RequestHandler } from 'express'
import { z } from 'zod'
import { HEADER_USER_ID, HEADER_USER_ROLE } from './auth-context'
import { HttpError } from './errors'

export const activitySubject = z.enum(['MATH', 'PHYS', 'SI', 'INFO', 'LANG'])
export const activityGroups = z.array(z.strictObject({
  date: z.iso.date(),
  type: z.enum(['EXERCISE_RESOLVED', 'PROBLEM_COMPLETED', 'TD_SUBMITTED', 'CONCOURS_SUBMITTED', 'PROBLEM_SUBMITTED']),
  subjectCode: activitySubject.nullable(),
  count: z.number().int().positive(),
}))
export type ActivityGroup = z.infer<typeof activityGroups>[number]

const casablancaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' })

export function groupStudentActivity(events: readonly (Pick<ActivityGroup, 'type' | 'subjectCode'> & { occurredAt: Date })[]): ActivityGroup[] {
  const groups = new Map<string, ActivityGroup>()
  for (const { occurredAt, type, subjectCode } of events) {
    const date = casablancaDate.format(occurredAt)
    const key = `${date}:${type}:${subjectCode}`
    const group = groups.get(key)
    if (group) group.count++
    else groups.set(key, { date, type, subjectCode, count: 1 })
  }
  return [...groups.values()]
}

// createServiceApp authenticates the service secret before calls reach this route.
export function studentActivityHandler(load: (userId: string) => Promise<ActivityGroup[]>): RequestHandler {
  return async (req, res) => {
    if (req.header(HEADER_USER_ID) || req.header(HEADER_USER_ROLE)) throw new HttpError(403, 'Accès interne uniquement.')
    const userId = z.uuid().parse(req.query.userId)
    res.set('Cache-Control', 'private, no-store').json(await load(userId))
  }
}
