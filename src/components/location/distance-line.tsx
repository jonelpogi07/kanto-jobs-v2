import { useAuth } from '@/lib/auth'
import { distanceLabel, kmBetween } from '@/lib/geo'
import { openHomePinSheet } from '@/components/home-location-sheet'

/**
 * "1.1 km away" from the viewer's home pin. Pass `km` when the server measured it (services),
 * or `target` when the pin is public (merchants). Guests see nothing; a signed-in viewer
 * without a home pin gets a link that opens the home-pin sheet.
 */
export function DistanceLine({
  km,
  target,
}: {
  km?: number | null
  target?: { lat: number; lng: number } | null
}) {
  const { user } = useAuth()
  if (!user) return null

  if (user.homeLat == null || user.homeLng == null) {
    return (
      <button
        type="button"
        className="min-h-6 text-left text-[11px] font-semibold text-[var(--accent-ink)] underline"
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          openHomePinSheet()
        }}
      >
        Set your home pin to see distance
      </button>
    )
  }

  const value = km ?? kmBetween({ lat: user.homeLat, lng: user.homeLng }, target ?? null)
  return value == null ? null : <span className="text-[11px] font-semibold">{distanceLabel(value)}</span>
}
