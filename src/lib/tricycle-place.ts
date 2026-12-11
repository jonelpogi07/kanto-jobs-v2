import type { Pin } from '@/types'
import { kmBetween } from './geo.ts'

type Side = 'pickup' | 'dropoff'

/** "Banaba, Bamban", or null when the pin has no barangay (old bookings). */
export function pinPlace(pin: Pin): string | null {
  const barangay = pin.barangay?.trim()
  if (!barangay) return null
  const city = pin.city?.trim()
  return city ? `${barangay}, ${city}` : barangay
}

/** The landmark the client typed, or null. */
export function pinLandmark(pin: Pin): string | null {
  return pin.label?.trim() || null
}

/** Place, else landmark (old bookings), else a plain name for the pin. */
export function pinHeadline(pin: Pin, side: Side): string {
  return pinPlace(pin) ?? pinLandmark(pin) ?? (side === 'pickup' ? 'Pickup pin' : 'Drop-off pin')
}

/** The landmark under the place; null when the headline already shows it. */
export function pinSubline(pin: Pin): string | null {
  return pinPlace(pin) ? pinLandmark(pin) : null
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
