import type { Pin } from '@/types'
import { kmBetween } from './geo.ts'

type Side = 'pickup' | 'dropoff'

/** "Brgy. Banaba", or null when the pin has no barangay (old bookings). */
export function pinPlace(pin: Pin): string | null {
  const barangay = pin.barangay?.trim()
  return barangay ? `Brgy. ${barangay}` : null
}

/** The landmark the client typed, else a plain name for the pin. */
export function pinSubLabel(pin: Pin, side: Side): string {
  return pin.label?.trim() || (side === 'pickup' ? 'Pickup pin' : 'Drop-off pin')
}

export function pinHeadline(pin: Pin, side: Side): string {
  return pinPlace(pin) ?? pinSubLabel(pin, side)
}

/** "about 2.3 km" (straight line); never "0.0 km" for a short trip. */
export function tripDistanceLabel(pickup: Pin | null, dropoff: Pin | null): string | null {
  const km = kmBetween(pickup, dropoff)
  return km === null ? null : `about ${Math.max(km, 0.1).toFixed(1)} km`
}

/** Old titles were saved with raw coordinates; show them as pin names instead. */
export function cleanTricycleTitle(title: string): string {
  let n = 0
  return title.replace(/-?\d+\.\d{3,}, -?\d+\.\d{3,}/g, () => (n++ === 0 ? 'Pickup pin' : 'Drop-off pin'))
}
