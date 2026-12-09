/** Distance helpers for the Explore tabs and the post-gig nearby search. */

export const RADIUS_PRESETS = [1, 3, 5, 10] as const

/** Browsing starts wider than a single block; 1 km stays the post-gig default. */
export const DEFAULT_BROWSE_RADIUS_KM = 3
export const DEFAULT_POST_RADIUS_KM = 1

export function radiusLabel(km: number | null | undefined): string {
  return km == null ? 'Any' : `${km} km`
}

/** "0.6 km away"; null stays null so a legacy gig shows no distance. */
export function distanceLabel(km: number | null | undefined): string | null {
  if (km == null || !Number.isFinite(km)) return null
  const value = km < 10 ? km.toFixed(1) : String(Math.round(km))
  return `${value} km away`
}

export type NearbyEmptyReason = 'no-pin' | 'none-within-radius' | 'hidden-by-filters' | null

export function emptyStateReason(input: {
  hasPin: boolean
  counted: number
  afterFilters: number
}): NearbyEmptyReason {
  if (!input.hasPin) return 'no-pin'
  if (input.counted === 0) return 'none-within-radius'
  if (input.afterFilters === 0) return 'hidden-by-filters'
  return null
}

/** Nearest first; anything without a distance goes last. */
export function sortByNearest<T extends { distanceKm?: number | null }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const left = a.distanceKm
    const right = b.distanceKm
    if (left == null && right == null) return 0
    if (left == null) return 1
    if (right == null) return -1
    return left - right
  })
}
