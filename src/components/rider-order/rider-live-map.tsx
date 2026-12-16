import { useEffect, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, useMap } from 'react-leaflet'
import { MapTiles } from '@/components/location/map-tiles'
import { parseManilaDateTime } from '@/lib/date-time'
import { locationFreshness } from '@/lib/rider-order'
import 'leaflet/dist/leaflet.css'
import type { OrderRouteDTO, RiderLocationDTO } from '@/types'

function pinIcon(fill: string, label: string, glyph: string) {
  return L.divIcon({
    className: 'kanto-route-pin',
    html:
      `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;width:96px">` +
      `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" style="fill:${fill}" stroke="#fff" stroke-width="2"/>` +
      `<circle cx="12" cy="10" r="4.9" fill="#fff"/>` +
      `<g transform="translate(7.4 5.4) scale(0.38)" fill="none" stroke="${fill}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>` +
      `</svg>` +
      `<span style="white-space:nowrap;border-radius:999px;border:1px solid var(--border);background:var(--card);color:var(--foreground);padding:1px 6px;font:700 10px/1.4 ui-sans-serif,system-ui,sans-serif;box-shadow:var(--shadow-card)">${label}</span>` +
      `</div>`,
    iconSize: [96, 46],
    iconAnchor: [48, 28],
  })
}

const STORE_GLYPH = `<path d="M3 9.5 4.5 4.5h15L21 9.5"/><path d="M4.5 9.5V20h15V9.5"/><path d="M9.5 20v-5.5h5V20"/>`
const CLIENT_GLYPH = `<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>`
const RIDER_GLYPH = `<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17v-3.5l-3-3 4-3 2 3h2"/>`

const storeIcon = pinIcon('var(--primary)', 'Store', STORE_GLYPH)
const clientIcon = pinIcon('var(--success)', 'Client', CLIENT_GLYPH)
const riderIcon = pinIcon('var(--accent-ink)', 'Rider', RIDER_GLYPH)

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = points.map(([lat, lng]) => `${lat},${lng}`).join('|')
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [28, 28] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Keep the rider in the middle of the map while they ride to the store or to the client. */
function FollowRider({ rider }: { rider: RiderLocationDTO }) {
  const map = useMap()
  const key = `${rider.lat},${rider.lng}`
  useEffect(() => {
    map.setView([rider.lat, rider.lng], Math.max(map.getZoom(), 15), { animate: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Pickup, drop-off and (while a rider is attached) the rider's live position. */
export function RiderLiveMap({
  pickup,
  dropoff,
  rider,
  route,
  height = 220,
}: {
  pickup: { lat: number; lng: number; label: string | null }
  dropoff: { lat: number; lng: number; label: string | null }
  rider?: RiderLocationDTO | null
  route?: OrderRouteDTO | null
  height?: number
}) {
  const points: [number, number][] = [[pickup.lat, pickup.lng], [dropoff.lat, dropoff.lng]]
  if (rider) points.push([rider.lat, rider.lng])
  const routeLines = [route?.toStore, route?.toDropoff].filter((l): l is [number, number][] => Boolean(l && l.length > 1))
  const fitPoints = routeLines.length ? [...points, ...routeLines.flat()] : points
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(timer)
  }, [])
  const ageSeconds = rider ? Math.max(0, Math.round((now.getTime() - (parseManilaDateTime(rider.updatedAt)?.getTime() ?? now.getTime())) / 1000)) : 0
  const center: [number, number] = rider ? [rider.lat, rider.lng] : points[0]

  return (
    <div className="flex flex-col gap-1.5">
      <div className="kanto-map isolate relative overflow-hidden rounded-xl border border-border bg-secondary shadow-card" style={{ height }}>
        <MapContainer
          center={center}
          zoom={rider ? 15 : 14}
          scrollWheelZoom={false}
          dragging={false}
          zoomControl={false}
          style={{ height: '100%', width: '100%' }}
        >
          <MapTiles />
          {/* First line is the leg the rider is driving now; a later leg is fainter. Dashed = straight-line estimate. */}
          {routeLines.map((line, i) => (
            <Polyline
              key={i}
              positions={line}
              interactive={false}
              className={`kanto-route-line${i === 0 ? '' : ' kanto-route-line-later'}`}
              pathOptions={{ weight: 4, lineCap: 'round', lineJoin: 'round' }}
            />
          ))}
          <Marker position={points[0]} icon={storeIcon} />
          <Marker position={points[1]} icon={clientIcon} />
          {rider ? <Marker position={[rider.lat, rider.lng]} icon={riderIcon} /> : null}
          {rider ? <FollowRider rider={rider} /> : <FitBounds points={fitPoints} />}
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
