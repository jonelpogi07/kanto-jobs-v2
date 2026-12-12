import { API_BASE_URL } from '@/services/api'
import { tokenStorage } from '@/services/token'
import { assertImageSize, toUploadableImage } from '@/lib/image'

/** Uploads an image to `/uploads/{folder}` and returns its public URL. */
async function uploadImage(original: File, folder: string): Promise<string> {
  assertImageSize(original)
  const file = await toUploadableImage(original)
  assertImageSize(file)
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch(`${API_BASE_URL}/uploads/${folder}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenStorage.get() ?? ''}`,
    },
    body: formData,
  })
  if (!res.ok) {
    const message = await res
      .json()
      .then((body: { message?: string }) => body?.message)
      .catch(() => undefined)
    throw new Error(message || 'Upload failed')
  }
  const data = (await res.json()) as { url: string }
  return data.url
}

export function uploadProfileImage(file: File): Promise<string> {
  return uploadImage(file, 'profile')
}

export function uploadGigImage(file: File): Promise<string> {
  return uploadImage(file, 'gig')
}

export function uploadMerchantImage(file: File): Promise<string> {
  return uploadImage(file, 'merchant')
}

export function uploadMerchantProductImage(file: File): Promise<string> {
  return uploadImage(file, 'merchant-product')
}

export function uploadServiceProviderImage(file: File): Promise<string> {
  return uploadImage(file, 'service-provider')
}

export function uploadServicePackageImage(file: File): Promise<string> {
  return uploadImage(file, 'service-package')
}

/** Properties reuse the service-provider folder: same image pipeline, no extra backend upload route. */
export function uploadPropertyImage(file: File): Promise<string> {
  return uploadImage(file, 'service-provider')
}

/** Reuses the service-package folder: same image pipeline, no extra backend upload route. */
export function uploadGigsterServiceImage(file: File): Promise<string> {
  return uploadImage(file, 'service-package')
}

export function uploadAppealEvidence(file: File): Promise<string> {
  return uploadImage(file, 'appeal')
}

export function uploadTopupProof(file: File): Promise<string> {
  return uploadImage(file, 'topup')
}

/** Tricycle documents (driver license, LTFRB permit). */
export function uploadTricycleDocument(file: File): Promise<string> {
  return uploadImage(file, 'tricycle-document')
}

/** Client payment proof for a rider order, and the rider's pabili receipt. */
export function uploadOrderProof(file: File): Promise<string> {
  return uploadImage(file, 'order-proof')
}

/** A Partner Rider's valid ID. */
export function uploadRiderDocument(file: File): Promise<string> {
  return uploadImage(file, 'rider-document')
}
