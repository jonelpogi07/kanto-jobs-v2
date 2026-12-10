interface Point {
  lat: number
  lng: number
}

/** Great-circle distance in metres (haversine, Earth radius 6371000 m). */
export function distanceMeters(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

/** Straight-line km between two pins, rounded to 0.1; null when either pin is missing. */
export function kmBetween(a: Point | null, b: Point | null): number | null {
  if (!a || !b) return null
  return Math.round(distanceMeters(a, b) / 100) / 10
}

/** "1.1 km away"; "Under 0.1 km away" when the rounded distance is zero. */
export function distanceLabel(km: number): string {
  return km < 0.1 ? 'Under 0.1 km away' : `${km.toFixed(1)} km away`
}
