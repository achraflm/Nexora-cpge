export const maxPhotoPixels = 24_000_000

export function photoDimensions(bytes) {
  if (bytes.length >= 30 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    const type = bytes.toString('ascii', 12, 16)
    if (type === 'VP8X' && !(bytes[20] & 2)) return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]
    if (type === 'VP8 ' && bytes.subarray(23, 26).equals(Buffer.from([0x9d, 1, 0x2a]))) {
      return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]
    }
    if (type === 'VP8L' && bytes[20] === 0x2f) {
      const dimensions = bytes.readUInt32LE(21)
      return [(dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1]
    }
    return []
  }
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' && bytes.length >= 24) {
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  }
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return []
  let offset = 2
  while (offset + 8 < bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    if (marker === 0xda || marker === 0xd9 || offset + 7 >= bytes.length) break
    const size = bytes.readUInt16BE(offset)
    if (size < 2 || offset + size > bytes.length) break
    if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 8) return [bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3)]
    offset += size
  }
  return []
}
