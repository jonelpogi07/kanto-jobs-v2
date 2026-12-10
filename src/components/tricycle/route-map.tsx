import { useEffect } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, useMap } from 'react-leaflet'
import { MapTiles } from '@/components/tricycle/map-tiles'
import 'leaflet/dist/leaflet.css'
import type { Pin } from '@/types'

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

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = points.map(([lat, lng]) => `${lat},${lng}`).join('|')
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [28, 28] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Read-only map of a tricycle gig's pickup and drop-off pins, or one venue pin when there is no drop-off. */
export function RouteMap({ pickup, dropoff, height = 180 }: { pickup: Pin; dropoff?: Pin; height?: number }) {
  const points: [number, number][] = [[pickup.lat, pickup.lng]]
  if (dropoff) points.push([dropoff.lat, dropoff.lng])
  return (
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
        {points[1] ? <Marker position={points[1]} icon={dropoffIcon} /> : null}
        <FitBounds points={points} />
      </MapContainer>
    </div>
  )
}
