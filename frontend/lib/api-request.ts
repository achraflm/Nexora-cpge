export function hasTrustedOrigin(request: Request, origin = process.env.APP_ORIGIN || 'http://localhost:3000') {
  return request.headers.get('origin') === origin && request.headers.get('sec-fetch-site') !== 'cross-site'
}

export function mediaType(request: Request) {
  return request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
}

type BodyReadResult =
  | { ok: true; body: Uint8Array<ArrayBuffer> }
  | { ok: false; reason: 'missing' | 'too-large' | 'unreadable' }

export async function readRequestBody(request: Request, maxBytes: number): Promise<BodyReadResult> {
  if (Number(request.headers.get('content-length')) > maxBytes) return { ok: false, reason: 'too-large' }
  if (!request.body) return { ok: false, reason: 'missing' }
  if (request.bodyUsed || request.body.locked) return { ok: false, reason: 'unreadable' }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > maxBytes) {
        void reader.cancel().catch(() => {})
        return { ok: false, reason: 'too-large' }
      }
      chunks.push(value)
    }
  } catch {
    return { ok: false, reason: 'unreadable' }
  } finally {
    reader.releaseLock()
  }
  const body = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { ok: true, body }
}
