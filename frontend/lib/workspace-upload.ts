import { maxFileBytes, maxPhotos, maxUploadBytes } from '../../shared/digitization/contracts'

const supportedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
export const sourceAccept = [...supportedTypes, '.pdf', '.jpg', '.jpeg', '.png', '.webp'].join(',')
const MiB = 1024 * 1024
export const uploadLimits = `${maxFileBytes / MiB} Mio par fichier, ${maxUploadBytes / MiB} Mio au total`

export function inspectUpload(files: readonly Pick<File, 'name' | 'size' | 'type'>[]) {
  const bytes = files.reduce((total, file) => total + file.size, 0)
  let pdfCount = 0
  let error = ''

  for (const file of files) {
    const type = file.type.toLowerCase()
    const hasType = type !== '' && type !== 'application/octet-stream'
    if (!file.size) {
      error = `« ${file.name} » est vide.`
      break
    }
    if (hasType && !supportedTypes.has(type)) {
      error = `Format de « ${file.name} » non pris en charge. Choisissez un PDF ou des photos JPEG, PNG ou WebP.`
      break
    }
    if (type === 'application/pdf' || (!hasType && /\.pdf$/i.test(file.name))) pdfCount++
  }

  if (!error && pdfCount && files.length > 1) error = 'Un PDF doit être déposé seul.'
  if (!error && files.length > maxPhotos) error = `Sélectionnez au maximum ${maxPhotos} photos.`
  if (!error && (bytes > maxUploadBytes || files.some(file => file.size > maxFileBytes))) {
    error = `Limite du dépôt dépassée. Maximum ${uploadLimits}.`
  }
  return { bytes, error }
}
