export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_IMAGE_MB = 8

const PASSTHROUGH_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Unsupported or corrupt image.'))
    img.src = src
  })
}

export function assertImageSize(file: File): void {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}" is too large. Please choose an image under ${MAX_IMAGE_MB} MB.`)
  }
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image.`)
  }
}

// Must match CloudinaryService.ALLOWED on the backend.
const UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

/** Re-encodes formats the backend rejects (HEIC, AVIF, BMP, image/jpg…) as JPEG. */
export async function toUploadableImage(file: File): Promise<File> {
  if (UPLOAD_TYPES.has(file.type.toLowerCase())) return file
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url).catch(() => {
      throw new Error(`"${file.name}" isn't a supported format. Please use JPG, PNG or WebP.`)
    })
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    canvas.getContext('2d')?.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (!blob) throw new Error(`Could not convert "${file.name}".`)
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function prepareImageFile(file: File): Promise<string> {
  assertImageSize(file)
  const dataUrl = await readAsDataUrl(file)

  // Keep crisp native resolution for common formats; only normalize format when needed.
  if (PASSTHROUGH_TYPES.has(file.type.toLowerCase())) {
    return dataUrl
  }

  const img = await loadImage(dataUrl)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth || img.width
  canvas.height = img.naturalHeight || img.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return dataUrl
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.92)
}