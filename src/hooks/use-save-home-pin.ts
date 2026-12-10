import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { ME_KEY, useAuth } from '@/lib/auth'
import { shouldSaveHomePin } from '@/lib/venue'
import { tokenStorage } from '@/services/token'
import { api } from '@/services/api'
import type { Pin } from '@/types'

/** After a successful booking or order, keep its place as the home pin when the user ticked the box. Never throws. */
export function useSaveHomePin() {
  const { user } = useAuth()
  const { mutate } = useSWRConfig()
  return async function saveHomePin(pin: Pin | null, saveAsHome: boolean) {
    if (!pin || !shouldSaveHomePin({ hasHome: user?.homeLat != null && user?.homeLng != null, saveAsHome })) return
    try {
      await api.users.updateMyLocation({ lat: pin.lat, lng: pin.lng })
      await mutate([ME_KEY, tokenStorage.get()])
    } catch {
      toast.error('Could not save your home pin', { description: 'You can set it later in Profile.' })
    }
  }
}
