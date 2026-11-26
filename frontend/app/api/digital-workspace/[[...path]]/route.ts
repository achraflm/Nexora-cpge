import { hasTrustedOrigin, mediaType, readRequestBody } from '@/lib/api-request'
import { gateway, getSession } from '@/lib/server-auth'
import { maxUploadBytes } from '../../../../../shared/digitization/contracts'

type Context = { params: Promise<{ path?: string[] }> }
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const fail = (status: number, message: string) => Response.json({ message }, { status, headers })

async function proxy(request: Request, { params }: Context) {
  const write = request.method !== 'GET'
  if (write && !hasTrustedOrigin(request)) return fail(403, 'Origine refusée.')
  const path = (await params).path ?? []
  const recognition = request.method === 'GET' && path.length === 1 && path[0] === 'recognition'
  const regionIndex = request.method === 'GET' && path.length === 5 && path[0] === 'documents'
    && path[2] === 'versions' && path[4] === 'regions'
  if (!recognition && (!['folders', 'documents'].includes(path[0]) || (path.length > 4 && !regionIndex)
    || path.some(part => !/^[\w-]{1,80}$/.test(part)))) {
    return fail(404, 'Route inconnue.')
  }
  const scan = path[0] === 'documents' && path.length === 3 && path[2] === 'scan'
  if (request.method === 'DELETE' && !scan && (path[0] !== 'folders' || path.length !== 2)) return fail(404, 'Route inconnue.')
  const upload = request.method === 'PUT' && path.length === 3 && (path[2] === 'source' || scan)
  const sheetExport = request.method === 'POST' && path.length === 2 && path[0] === 'documents' && path[1] === 'pochette-pdf'
  try {
    const session = await getSession()
    if (!session) return fail(401, 'Connexion requise.')
    if (session.user.role !== 'STUDENT') return fail(403, 'Espace réservé aux étudiants.')
    const requestHeaders: Record<string, string> = { Authorization: 'Bearer ' + session.accessToken }
    let body: Uint8Array<ArrayBuffer> | undefined
    if (write && request.method !== 'DELETE') {
      const expected = sheetExport ? 'application/octet-stream' : upload ? 'multipart/form-data' : 'application/json'
      if (mediaType(request) !== expected) return fail(415, 'Format de requête non pris en charge.')
      const result = await readRequestBody(request, sheetExport ? maxUploadBytes : upload ? maxUploadBytes + 1024 * 1024 : 1024 * 1024)
      if (!result.ok) return fail(result.reason === 'too-large' ? 413 : 400, 'Corps de requête illisible ou trop volumineux.')
      body = result.body
      requestHeaders['Content-Type'] = request.headers.get('content-type')!
    }
    const response = await gateway('/exams/workspace/' + path.map(encodeURIComponent).join('/') + new URL(request.url).search, {
      method: request.method, headers: requestHeaders, body, signal: request.signal,
    }, sheetExport ? 110_000 : upload ? 45_000 : 10_000)
    const returned = new Headers(headers)
    for (const key of ['content-type', 'content-disposition', 'content-security-policy']) {
      const value = response.headers.get(key)
      if (value) returned.set(key, value)
    }
    return new Response(response.body, { status: response.status, headers: returned })
  } catch {
    return fail(503, 'L’espace de numérisation est momentanément indisponible.')
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as PUT, proxy as DELETE }
