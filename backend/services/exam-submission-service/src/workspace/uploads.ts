import { createHash } from 'node:crypto'
import { HttpError } from '@cnc/common'
import { maxFileBytes, maxPhotos, maxUploadBytes } from '../../../../../shared/digitization/contracts'

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const pngEnd = Buffer.from('0000000049454e44ae426082', 'hex')

function detect(bytes: Buffer) {
  if (/^%PDF-\d\.\d/.test(bytes.subarray(0, 8).toString('ascii')) &&
    /%%EOF\s*$/.test(bytes.subarray(-2048).toString('latin1'))) return 'application/pdf'
  if (bytes.length >= 8 && bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) &&
    bytes.readUInt16BE(bytes.length - 2) === 0xffd9) return 'image/jpeg'
  if (bytes.length >= 45 && bytes.subarray(0, 8).equals(pngSignature) &&
    bytes.subarray(12, 16).toString('ascii') === 'IHDR' && bytes.subarray(-12).equals(pngEnd)) return 'image/png'
  if (bytes.length >= 30 && bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) === bytes.length - 8 &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16))) return 'image/webp'
  throw new HttpError(415, 'Unsupported file type or invalid file signature.')
}

export async function parseOriginals(parts: (string | File)[]) {
  if (!parts.length || parts.length > maxPhotos) throw new HttpError(400, 'Upload one PDF or up to 12 photos.')
  let total = 0
  const originals = []
  for (const [index, part] of parts.entries()) {
    if (!(part instanceof File) || !part.size) throw new HttpError(400, 'An uploaded file is empty.')
    total += part.size
    if (part.size > maxFileBytes || total > maxUploadBytes) throw new HttpError(413, 'Document exceeds the upload limit.')
    const bytes = Buffer.from(await part.arrayBuffer())
    const mime = detect(bytes)
    if (part.type && part.type !== 'application/octet-stream' && part.type.toLowerCase() !== mime) {
      throw new HttpError(415, 'Declared file type does not match its contents.')
    }
    if (mime === 'application/pdf' && parts.length > 1) throw new HttpError(400, 'Upload one PDF or a set of photos.')
    const name = part.name.split(/[\\/]/).pop()?.replace(/[^\p{L}\p{N} ._()\-]/gu, '_').slice(0, 160) || 'document'
    originals.push({ ordinal: index + 1, mime, name, bytes, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  return originals
}

export async function parseUpload(body: unknown, contentType?: string) {
  if (!contentType || !Buffer.isBuffer(body)) throw new HttpError(415, 'Multipart form required.')
  const form = await new Response(new Uint8Array(body), { headers: { 'Content-Type': contentType } }).formData()
    .catch(() => { throw new HttpError(400, 'Unreadable multipart upload.') })
  if ([...form.keys()].some(key => key !== 'files')) throw new HttpError(400, 'Unexpected field in upload.')
  return parseOriginals(form.getAll('files'))
}
