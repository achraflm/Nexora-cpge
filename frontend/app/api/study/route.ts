import { hasTrustedOrigin, mediaType, readRequestBody } from '@/lib/api-request'
import { proxyStudyJson, studyApiError } from '@/lib/study-api-proxy'

const unavailable = 'Le contenu pédagogique est momentanément indisponible.'

export function GET() {
  return proxyStudyJson('/catalog/chapters', unavailable)
}

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) return studyApiError('Origine refusée.', 403)
  const exerciseId = new URL(request.url).searchParams.get('exercise') ?? ''
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(exerciseId)) return studyApiError('Exercice introuvable.', 404)
  if (mediaType(request) !== 'application/json') return studyApiError('Format JSON requis.', 415)
  const result = await readRequestBody(request, 1024)
  if (!result.ok) {
    if (result.reason === 'too-large') return studyApiError('Évaluation trop volumineuse.', 413)
    if (result.reason === 'missing') return studyApiError('Évaluation manquante.', 400)
    return studyApiError('Évaluation illisible.', 400)
  }
  return proxyStudyJson(`/catalog/exercises/${exerciseId}/attempts`, unavailable, result.body)
}
