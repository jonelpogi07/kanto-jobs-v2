import { API_BASE_URL } from '@/services/api'
import { tokenStorage } from '@/services/token'

export async function uploadProfileImage(file: File): Promise<string> {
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

export async function uploadAppealEvidence(file: File): Promise<string> {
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