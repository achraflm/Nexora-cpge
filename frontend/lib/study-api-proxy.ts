import 'server-only'
import { gateway, getSession } from './server-auth'

const headers = { 'Cache-Control': 'private, no-store' }

export function studyApiError(message: string, status: number) {
  return Response.json({ message }, { status, headers })
}

export async function proxyStudyJson(path: string, unavailableMessage: string, body?: Uint8Array<ArrayBuffer>) {
  try {
    const session = await getSession()
    if (!session) return studyApiError('Connexion requise.', 401)
    const response = await gateway(path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${session.accessToken}` },
      body,
    })
    return new Response(response.body, { status: response.status, headers: { ...headers, 'Content-Type': 'application/json' } })
  } catch {
    return studyApiError(unavailableMessage, 503)
  }
}
