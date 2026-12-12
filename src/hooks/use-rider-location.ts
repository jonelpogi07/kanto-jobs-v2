import { useEffect, useState } from 'react'
import { api } from '@/services/api'

const SEND_EVERY_MS = 15_000

/**
 * Sends the rider's position while the tab is visible, at most every 15 s.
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

    let lastSentAt = 0
    const watchId = navigator.geolocation.watchPosition(
      (next) => {
        const { latitude: lat, longitude: lng } = next.coords
        setPosition({ lat, lng, error: null })
        if (document.visibilityState !== 'visible') return
        const now = Date.now()
        if (now - lastSentAt < SEND_EVERY_MS) return
        lastSentAt = now
        void api.partnerRiders.updateLocation(lat, lng).catch(() => {
          // A failed send is not worth an error: the next tick retries.
        })
      },
      (cause) => {
        const message = cause.code === cause.PERMISSION_DENIED
          ? 'Allow location access so clients can see you coming.'
          : 'We could not read your location.'
        setPosition({ lat: null, lng: null, error: message })
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [active])

  return position
}
