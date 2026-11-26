import { HttpError } from '@cnc/common'
import { z } from 'zod'
import { blocksSchema } from './domain'
import { checkExport, ProcessorError, runProcessor } from './processor'

const name = z.string().trim().min(1).max(240).refine(value => !value.includes('\0'))
const data = z.string().min(4).max(24_000_000).refine(value =>
  value.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(value))
const entries = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('markdown'), markdown: z.string().max(130_000).refine(value => !value.includes('\0')) }),
  z.strictObject({ kind: z.literal('pdf'), name, data }),
  z.strictObject({ kind: z.literal('image'), name, data }),
  z.strictObject({ kind: z.literal('regions'), name, blocks: blocksSchema,
    pages: z.array(z.strictObject({ number: z.number().int().min(1).max(24), data })).max(24) }),
])

const sheet = z.strictObject({ title: name, entries: z.array(entries).min(1).max(96) })
let active = false

export async function compilePochettePdf(body: unknown, signal: AbortSignal) {
  if (!Buffer.isBuffer(body)) throw new HttpError(400, 'Export de fiche invalide.')
  let input: unknown
  try { input = JSON.parse(body.toString('utf8')) } catch { throw new HttpError(400, 'Export de fiche invalide.') }
  const parsed = sheet.parse(input)
  if (active) throw new HttpError(429, 'Un export est déjà en cours sur ce poste.')
  active = true
  try {
    return checkExport(await runProcessor({ kind: 'SHEET_PDF', ...parsed }, signal, () => {}), 'PDF')
  } catch (error) {
    if (error instanceof ProcessorError) throw new HttpError(502, 'Le PDF de la fiche n’a pas pu être généré. Vérifiez les documents importés.')
    throw error
  } finally { active = false }
}
