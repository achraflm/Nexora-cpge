import { hasTrustedOrigin, mediaType, readRequestBody } from '@/lib/api-request'
import { proxyStudyJson, studyApiError } from '@/lib/study-api-proxy'

const unavailable = 'Statistiques momentanément indisponibles.'

export function GET() {
  return proxyStudyJson('/analytics/me/summary', unavailable)
}

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) return studyApiError('Origine refusée.', 403)
  if (mediaType(request) !== 'application/json') return studyApiError('Format JSON requis.', 415)
  const result = await readRequestBody(request, 4096)
  if (!result.ok) {
    if (result.reason === 'too-large') return studyApiError('Activité trop volumineuse.', 413)
    if (result.reason === 'missing') return studyApiError('Activité manquante.', 400)
    return studyApiError('Activité illisible.', 400)
  }
  return proxyStudyJson(`/analytics/activities`, unavailable, result.body)
}
