export const MAX_IMAGE_BYTES = 8 * 1024 * 1024
export const MAX_IMAGE_MB = 8

/**
 * iPhone photos are often 4000 px or more on the long side. Uploading them as they are fails on
 * iPhone Safari (the canvas runs out of memory) and on slow mobile networks. We scale every photo
 * down to this longest side before it leaves the phone.
 */
export const MAX_IMAGE_DIMENSION = 2048

/** Hard cap on the picked file, so the phone is not asked to decode something absurd. */
export const MAX_SOURCE_BYTES = 40 * 1024 * 1024

const PASSTHROUGH_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp'])

// Must match CloudinaryService.ALLOWED on the backend.
const UPLOAD_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Unsupported or corrupt image.'))
    img.src = src
  })
}

/** Throws unless the picked file is an image the phone can decode at all. */
export function assertSourceImage(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image.`)
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error(`"${file.name}" is too large. Please choose an image under 40 MB.`)
  }
}

/** Throws unless the final file fits the backend's 8 MB limit. */
export function assertImageSize(file: File): void {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}" is too large. Please choose an image under ${MAX_IMAGE_MB} MB.`)
  }
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" is not a supported image.`)
  }
}

/**
 * Decodes a picked file. `createImageBitmap` with `from-image` keeps the EXIF rotation right, so a
 * photo taken in portrait does not come out sideways. Falls back to an <img> on older browsers.
 */
async function decodeImage(file: File): Promise<{
  source: CanvasImageSource
  width: number
  height: number
  release: () => void
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() }
    } catch {
      // Fall through to the <img> path; HEIC on some browsers only decodes there.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      release: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    throw new Error(`"${file.name}" isn't a supported format. Please use JPG, PNG or WebP.`)
  }
}

async function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/**
 * Makes a picked photo safe to upload: small enough to send over a phone network and small enough
 * in pixels that iOS Safari can encode it. Conversion also turns HEIC into JPEG, which the backend
 * only accepts.
 */
export async function toUploadableImage(file: File): Promise<File> {
  const type = file.type.toLowerCase()
  // Animated GIFs must keep their frames, so they are never drawn through a canvas.
  if (type === 'image/gif') return file

  const decoded = await decodeImage(file)
  try {
    const { source, width, height } = decoded
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(width, height))
    const targetWidth = Math.max(1, Math.round(width * scale))
    const targetHeight = Math.max(1, Math.round(height * scale))
    // A common JPEG that is already small enough and within the size limit can go as it is.
    if (scale === 1 && UPLOAD_TYPES.has(type) && file.size <= MAX_IMAGE_BYTES) return file

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(`Could not convert "${file.name}".`)
    ctx.fillStyle = '#ffffff' // PNG transparency would turn black in a JPEG.
    ctx.fillRect(0, 0, targetWidth, targetHeight)
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight)

    let blob = await canvasToJpeg(canvas, 0.85)
    if (!blob) throw new Error(`Could not convert "${file.name}".`)
    // A second try at a lower quality keeps a busy photo under the backend limit.
    if (blob.size > MAX_IMAGE_BYTES) blob = (await canvasToJpeg(canvas, 0.7)) ?? blob
    if (blob.size > MAX_IMAGE_BYTES) throw new Error(`"${file.name}" is too large. Please choose a smaller image.`)

    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' })
  } finally {
    decoded.release()
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`))
    reader.readAsDataURL(file)
  })
}

export async function prepareImageFile(file: File): Promise<string> {
  assertSourceImage(file)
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
