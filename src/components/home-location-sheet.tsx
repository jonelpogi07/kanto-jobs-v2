import { useEffect, useState } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { Button } from '@/components/ui/button'
import { ME_KEY } from '@/lib/auth'
import { useRefreshAll } from '@/hooks/use-api'
import { tokenStorage } from '@/services/token'
import { api } from '@/services/api'
import type { Pin } from '@/types'

const OPEN_EVENT = 'kanto:open-home-pin'

/** Open the home-pin sheet from a button or an action that needs a pin. It never opens on its own. */
export function openHomePinSheet() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

/** Home pin for pasakay rides and Delivery/Pabili orders. Opens only when asked. */
export function HomeLocationSheet() {
  const { mutate } = useSWRConfig()
  const refreshAll = useRefreshAll()
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState<Pin | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    function onOpen() {
      setOpen(true)
    }
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])

  async function save() {
    if (!pin) return
    setSaving(true)
    try {
      await api.users.updateMyLocation({ lat: pin.lat, lng: pin.lng })
      await mutate([ME_KEY, tokenStorage.get()])
      await refreshAll() // service distances are measured on the server
      toast.success('Home location saved')
      setOpen(false)
    } catch (error) {
      toast.error('Could not save your home location', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  function later() {
    setOpen(false)
  }

  return (
    <BottomSheetModal isOpen={open} onClose={later} title="Set your home location">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
          <p className="text-sm text-muted-foreground">
            Set your home location. Kanto-Jobs uses it for pabili, pasakay and padeliver. Only you can see it.
          </p>
          <LocationPinPicker value={pin} onChange={setPin} height={200} />
        </div>
        <div className="flex shrink-0 gap-2 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="outline" className="flex-1" onClick={later}>
            Later
          </Button>
          <Button type="button" className="flex-1" disabled={!pin || saving} onClick={() => void save()}>
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            Save
          </Button>
        </div>
      </div>
    </BottomSheetModal>
  )
}
