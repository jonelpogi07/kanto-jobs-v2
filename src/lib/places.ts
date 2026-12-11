// Free place data: Nominatim (OpenStreetMap) and Mapillary street-level photos.
// Nominatim forbids search-as-you-type and asks for at most ~1 request/second: search only on submit.
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_TOKEN as string | undefined
// Biases search to Tarlac (soft: results elsewhere in the Philippines still appear).
const VIEWBOX = '120.2,15.7,121.0,15.0'

export interface Place {
  name: string
  /** Street, barangay and city, e.g. "MacArthur Highway, San Roque, Bamban". */
  address: string
  lat: number
  lng: number
}

interface NominatimResult {
  lat: string
  lon: string
  name?: string
  display_name: string
  address?: Record<string, string | undefined>
}

function toPlace(r: NominatimResult): Place {
  const a = r.address ?? {}
  const street = [a.house_number, a.road].filter(Boolean).join(' ')
  const barangay = a.suburb ?? a.quarter ?? a.neighbourhood ?? a.village ?? a.hamlet
  const city = a.city ?? a.town ?? a.municipality
  const address = [street, barangay, city, a.state].filter((x, i, arr) => x && arr.indexOf(x) === i).join(', ')
  return {
    name: r.name || street || barangay || r.display_name.split(',')[0],
    address: address || r.display_name,
    lat: Number(r.lat),
    lng: Number(r.lon),
  }
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(`${NOMINATIM}${path}`, { signal, headers: { 'Accept-Language': 'en' } })
  if (!res.ok) throw new Error(`nominatim ${res.status}`)
  return (await res.json()) as T
}

export const searchPlaces = async (q: string, signal: AbortSignal) =>
  (await get<NominatimResult[]>(
    `/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=6&countrycodes=ph&viewbox=${VIEWBOX}`,
    signal,
  )).map(toPlace)

export async function describePin(lat: number, lng: number, signal: AbortSignal): Promise<Place | null> {
  const r = await get<NominatimResult & { error?: string }>(`/reverse?lat=${lat}&lon=${lng}&format=jsonv2&addressdetails=1&zoom=18`, signal)
  return r.error ? null : toPlace(r)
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
