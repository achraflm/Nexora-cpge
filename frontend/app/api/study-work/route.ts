import { hasTrustedOrigin, mediaType, readRequestBody } from '@/lib/api-request'
import { gateway, getSession } from '@/lib/server-auth'
import { workTex, type StudyWork } from '@/lib/study-work'

const headers = { 'Cache-Control': 'private, no-store' }
const error = (message: string, status: number) => Response.json({ message }, { status, headers })

async function proxy(request: Request, body?: Uint8Array<ArrayBuffer>) {
  try {
    const session = await getSession()
    if (!session) return error('Connexion requise.', 401)
    const query = new URL(request.url).searchParams
    const target = new URLSearchParams()
    for (const key of ['kind', 'resourceId']) {
      if (query.has(key)) target.set(key, query.get(key) ?? '')
    }
    const photo = request.method === 'GET' && query.get('file') === 'photo'
    const upstream = await gateway('/exams/study-work' + (photo ? '/photo?' : '?') + target.toString(), {
      method: request.method,
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        'Content-Type': request.headers.get('content-type') ?? 'application/json',
      },
      body,
    })
    if (request.method === 'GET' && query.get('file') === 'latex' && upstream.ok) {
      if (target.size !== 2) return error('Copie introuvable.', 404)
      const work = await upstream.json() as StudyWork | null
      if (!work?.latex) return error('Transcription introuvable.', 404)
      return new Response(workTex(work), { headers: {
        ...headers,
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': 'attachment; filename="copie.tex"',
        'X-Content-Type-Options': 'nosniff',
      } })
    }
    return new Response(upstream.body, { status: upstream.status, headers: {
      ...headers,
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      'X-Content-Type-Options': 'nosniff',
    } })
  } catch {
    return error('Les copies sont momentanément indisponibles.', 503)
  }
}

export function GET(request: Request) {
  return proxy(request)
}

export async function PUT(request: Request) {
  if (!hasTrustedOrigin(request)) return error('Origine refusée.', 403)
  const format = mediaType(request)
  if (format !== 'application/json' && format !== 'multipart/form-data') return error('Format de dépôt non reconnu.', 415)
  const maxBytes = format === 'multipart/form-data' ? 16 * 1024 * 1024 : 820_000
  const result = await readRequestBody(request, maxBytes)
  if (!result.ok) {
    if (result.reason === 'too-large') return error('Copie trop volumineuse.', 413)
    if (result.reason === 'missing') return error('Copie manquante.', 400)
    return error('La copie ne peut pas être lue.', 400)
  }
  return proxy(request, result.body)
}
