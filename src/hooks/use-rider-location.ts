import { useEffect, useState } from 'react'
import { api } from '@/services/api'

const SEND_EVERY_MS = 15_000

/**
 * Sends the rider's latest position every 15 s while the tab is visible, and right away when it becomes visible again.
 * The web app is foreground-only, so a locked phone simply stops updating.
 */
export function useRiderLocation(active: boolean) {
  const [position, setPosition] = useState<{ lat: number | null; lng: number | null; error: string | null }>({
    lat: null,
    lng: null,
    error: null,
  })

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !navigator.geolocation) {
      setPosition((current) => (active ? { ...current, error: 'This browser cannot share your location.' } : current))
      return
    }

    // Keep the newest fix and post it on a fixed tick, so a still rider keeps showing as live.
    let last: { lat: number; lng: number } | null = null
    const send = () => {
      if (!last || document.visibilityState !== 'visible') return
      void api.partnerRiders.updateLocation(last.lat, last.lng).catch(() => {
        // A failed send is not worth an error: the next tick retries.
      })
    }
    const watchId = navigator.geolocation.watchPosition(
      (next) => {
        const { latitude: lat, longitude: lng } = next.coords
        const first = last === null
        last = { lat, lng }
        setPosition({ lat, lng, error: null })
        if (first) send()
      },
      (cause) => {
        const message = cause.code === cause.PERMISSION_DENIED
          ? 'Allow location access so clients can see you coming.'
          : 'We could not read your location.'
        setPosition({ lat: null, lng: null, error: message })
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    )

    const timer = window.setInterval(send, SEND_EVERY_MS)
    const onVisible = () => send()
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      navigator.geolocation.clearWatch(watchId)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active])

  return position
}
