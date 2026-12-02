import useSWR from 'swr'
import { api } from '@/services/api'
import type { SystemSettingsDTO } from '@/types'

export function useSystemSettings() {
  return useSWR<SystemSettingsDTO>('/api/v1/settings', () => api.settings.get(), {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  })
}
