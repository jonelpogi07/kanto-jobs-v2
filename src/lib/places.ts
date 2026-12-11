// Free place data: Photon (OpenStreetMap search) and Mapillary street-level photos.
// Photon is a shared public service: callers must debounce.
const PHOTON = 'https://photon.komoot.io'
const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_TOKEN as string | undefined
// Biases search to Tarlac so "San Vicente" finds the local one first.
const BIAS = { lat: 15.274, lng: 120.566 }

export interface Place {
  name: string
  /** Street, barangay and city, e.g. "MacArthur Hwy, San Vicente, Tarlac City". */
  address: string
  lat: number
  lng: number
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: Record<string, string | undefined>
}

function toPlace(f: PhotonFeature): Place {
  const p = f.properties
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const area = p.district ?? p.locality
  const address = [street, area, p.city ?? p.county, p.state].filter((x, i, a) => x && a.indexOf(x) === i).join(', ')
  // Roads and areas are their own name; an unnamed building falls back to its street.
  return { name: p.name ?? street ?? area ?? 'Dropped pin', address, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }
}

async function photon(path: string, signal: AbortSignal): Promise<Place[]> {
  const res = await fetch(`${PHOTON}${path}`, { signal })
  if (!res.ok) throw new Error(`photon ${res.status}`)
  return ((await res.json()) as { features: PhotonFeature[] }).features.map(toPlace)
}

export const searchPlaces = (q: string, signal: AbortSignal) =>
  photon(`/api/?q=${encodeURIComponent(q)}&lat=${BIAS.lat}&lon=${BIAS.lng}&limit=6&lang=en`, signal)

export async function describePin(lat: number, lng: number, signal: AbortSignal): Promise<Place | null> {
  return (await photon(`/reverse?lat=${lat}&lon=${lng}&lang=en`, signal))[0] ?? null
}

/** Nearest street-level photo within ~40 m, or null (also when no Mapillary token is configured). */
export async function nearbyPhoto(lat: number, lng: number, signal: AbortSignal): Promise<string | null> {
  if (!MAPILLARY_TOKEN) return null
  const d = 0.0004
  const url =
    `https://graph.mapillary.com/images?access_token=${MAPILLARY_TOKEN}&fields=thumb_1024_url,computed_geometry&limit=20` +
    `&bbox=${lng - d},${lat - d},${lng + d},${lat + d}`
  const res = await fetch(url, { signal })
  if (!res.ok) return null
  const { data } = (await res.json()) as { data?: { thumb_1024_url?: string; computed_geometry?: { coordinates: [number, number] } }[] }
  const dist = (c?: [number, number]) => (c ? (c[0] - lng) ** 2 + (c[1] - lat) ** 2 : Infinity)
  const best = (data ?? []).filter((i) => i.thumb_1024_url).sort((a, b) => dist(a.computed_geometry?.coordinates) - dist(b.computed_geometry?.coordinates))[0]
  return best?.thumb_1024_url ?? null
}
