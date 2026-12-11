import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet'
import { MapTiles } from '@/components/tricycle/map-tiles'
import 'leaflet/dist/leaflet.css'
import { Crosshair, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { PinPlaceCard, PinSearch } from '@/components/location/pin-place'
import type { Pin } from '@/types'

/** Bamban, Tarlac — the app's home area, used until a pin exists. */
export const DEFAULT_PIN = { lat: 15.274, lng: 120.566 }

const pinSvg = (fill: string) =>
  '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
  `<path d="M12 22s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" style="fill:${fill}" stroke="#fff" stroke-width="2"/>` +
  '<circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>'

const makeIcon = (fill: string) =>
  L.divIcon({ className: 'kanto-pin', html: pinSvg(fill), iconSize: [30, 30], iconAnchor: [15, 30] })

export const pinIcon = makeIcon('var(--primary)')
export const dropoffPinIcon = makeIcon('var(--destructive)')

export function ClickToPin({ onChange }: { onChange: (pin: Pin) => void }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

export function RecenterOnValue({ value }: { value: Pin | null }) {
  const map = useMap()
  const last = useRef<{ lat: number; lng: number } | null>(null)
  useEffect(() => {
    if (!value) return
    if (last.current && last.current.lat === value.lat && last.current.lng === value.lng) return
    last.current = { lat: value.lat, lng: value.lng }
    map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15))
  }, [map, value])
  return null
}

/** Device geolocation with the picker's shared error copy. */
export function useLocate(onLocate: (lat: number, lng: number) => void) {
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)

  function locate() {
    setLocationError(null)
    if (!navigator.geolocation) {
      setLocationError('Location is not available on this device — drag the pin instead.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        onLocate(position.coords.latitude, position.coords.longitude)
      },
      (error) => {
        setLocating(false)
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission denied — drag the pin to set it instead.'
            : 'Could not get your location — drag the pin instead.',
        )
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    )
  }

  return { locate, locating, locationError }
}

interface LocationPinPickerProps {
  value: Pin | null
  onChange: (pin: Pin) => void
  label?: string
  showLabelInput?: boolean
  height?: number
}

/**
 * OpenStreetMap pin picker: tap the map, drag the marker, or use the device's
 * location. Works without geolocation permission — the pin stays draggable.
 */
export function LocationPinPicker({
  value,
  onChange,
  label,
  showLabelInput = false,
  height = 220,
}: LocationPinPickerProps) {
  const centre = value ?? DEFAULT_PIN
  const { locate: useCurrentLocation, locating, locationError } = useLocate((lat, lng) =>
    onChange({ lat, lng, label: value?.label ?? null }),
  )

  return (
    <div className="flex flex-col gap-2">
      {label ? <Label>{label}</Label> : null}
      {/* isolate keeps Leaflet's z-indexed panes under dropdowns/popovers */}
      <PinSearch onPick={onChange} />
      <div className="kanto-map isolate relative overflow-hidden rounded-2xl border border-border bg-secondary shadow-card" style={{ height }}>
        <MapContainer
          center={[centre.lat, centre.lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <MapTiles />
          <ClickToPin onChange={(pin) => onChange({ ...pin, label: value?.label ?? null })} />
          {value ? (
            <Marker
              position={[value.lat, value.lng]}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend(event) {
                  const { lat, lng } = (event.target as L.Marker).getLatLng()
                  onChange({ lat, lng, label: value.label ?? null })
                },
              }}
            />
          ) : null}
          <RecenterOnValue value={value} />
        </MapContainer>
      </div>
      <PinPlaceCard value={value} />
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={useCurrentLocation} disabled={locating}>
          {locating ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Crosshair aria-hidden="true" />}
          Use my current location
        </Button>
        {value ? (
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">Tap the map to drop a pin</span>
        )}
      </div>
      {locationError ? (
        <p role="status" className="text-xs text-muted-foreground">
          {locationError}
        </p>
      ) : null}
      {showLabelInput ? (
        <Input
          value={value?.label ?? ''}
          maxLength={255}
          placeholder="Landmark or short label (e.g. Bamban public market)"
          aria-label="Pin label"
          onChange={(event) => {
            if (!value) return
            onChange({ ...value, label: event.target.value })
          }}
          disabled={!value}
        />
      ) : null}
    </div>
  )
}
