import { useEffect, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, useMap } from 'react-leaflet'
import { MapTiles } from '@/components/tricycle/map-tiles'
import { parseManilaDateTime } from '@/lib/date-time'
import { locationFreshness } from '@/lib/rider-order'
import 'leaflet/dist/leaflet.css'
import type { RiderLocationDTO } from '@/types'

function pinIcon(fill: string) {
  return L.divIcon({
    className: 'kanto-route-pin',
    html:
      `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" style="fill:${fill}" stroke="#fff" stroke-width="2"/>` +
      `<circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  })
}

const pickupIcon = pinIcon('var(--primary)')
const dropoffIcon = pinIcon('var(--success)')
const riderIcon = pinIcon('var(--accent-ink)')

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = points.map(([lat, lng]) => `${lat},${lng}`).join('|')
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [28, 28] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Pickup, drop-off and (while a rider is attached) the rider's live position. */
export function RiderLiveMap({
  pickup,
  dropoff,
  rider,
  height = 220,
}: {
  pickup: { lat: number; lng: number; label: string | null }
  dropoff: { lat: number; lng: number; label: string | null }
  rider?: RiderLocationDTO | null
  height?: number
}) {
  const points: [number, number][] = [[pickup.lat, pickup.lng], [dropoff.lat, dropoff.lng]]
  if (rider) points.push([rider.lat, rider.lng])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(timer)
  }, [])
  const ageSeconds = rider ? Math.max(0, Math.round((now.getTime() - (parseManilaDateTime(rider.updatedAt)?.getTime() ?? now.getTime())) / 1000)) : 0

  return (
    <div className="flex flex-col gap-1.5">
      <div className="kanto-map isolate relative overflow-hidden rounded-xl border border-border bg-secondary shadow-card" style={{ height }}>
        <MapContainer
          center={points[0]}
          zoom={14}
          scrollWheelZoom={false}
          dragging={false}
          zoomControl={false}
          style={{ height: '100%', width: '100%' }}
        >
          <MapTiles />
          <Marker position={points[0]} icon={pickupIcon} />
          <Marker position={points[1]} icon={dropoffIcon} />
          {rider ? <Marker position={[rider.lat, rider.lng]} icon={riderIcon} /> : null}
          <FitBounds points={points} />
        </MapContainer>
      </div>
      {rider ? (
        <p className="text-xs text-muted-foreground">
          {locationFreshness(rider.updatedAt, now) === 'stale'
            ? "Rider's location isn't updating"
            : `Updated ${ageSeconds} s ago`}
        </p>
      ) : null}
    </div>
  )
}
