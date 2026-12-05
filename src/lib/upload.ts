import { API_BASE_URL } from '@/services/api'
import { tokenStorage } from '@/services/token'
import { assertImageSize } from '@/lib/image'

export async function uploadProfileImage(file: File): Promise<string> {
  assertImageSize(file);
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/uploads/profile`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenStorage.get() ?? ''}`,
    },
    body: formData,
  });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.url;
}

export async function uploadGigImage(file: File): Promise<string> {
  assertImageSize(file);
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/uploads/gig`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenStorage.get() ?? ''}`,
    },
    body: formData,
  });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.url;
}

async function uploadCatalogImage(file: File, folder: string): Promise<string> {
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
  if (!res.ok) throw new Error('Upload failed')
  const data = await res.json() as { url: string }
  return data.url
}

export function uploadMerchantImage(file: File): Promise<string> {
  return uploadCatalogImage(file, 'merchant')
}

export function uploadMerchantProductImage(file: File): Promise<string> {
  return uploadCatalogImage(file, 'merchant-product')
}

export function uploadServiceProviderImage(file: File): Promise<string> {
  return uploadCatalogImage(file, 'service-provider')
}

export function uploadServicePackageImage(file: File): Promise<string> {
  return uploadCatalogImage(file, 'service-package')
}

export async function uploadAppealEvidence(file: File): Promise<string> {
  assertImageSize(file);
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/uploads/appeal`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenStorage.get() ?? ''}`,
    },
    body: formData,
  });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.url;
}

export async function uploadTopupProof(file: File): Promise<string> {
  assertImageSize(file);
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE_URL}/uploads/topup`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenStorage.get() ?? ''}`,
    },
    body: formData,
  });
  if (!res.ok) throw new Error('Upload failed');
  const data = await res.json();
  return data.url;
}
