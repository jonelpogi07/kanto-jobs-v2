import { useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker } from 'react-leaflet'
import { Crosshair, Loader2 } from 'lucide-react'
import { MapTiles } from '@/components/tricycle/map-tiles'
import {
  ClickToPin,
  DEFAULT_PIN,
  RecenterOnValue,
  dropoffPinIcon,
  pinIcon,
  useLocate,
} from '@/components/tricycle/location-pin-picker'
import { Button } from '@/components/ui/button'
import { PinPlaceCard, PinSearch } from '@/components/location/pin-place'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { Pin } from '@/types'

interface RoutePinPickerProps {
  pickup: Pin | null
  dropoff: Pin | null
  onPickupChange: (pin: Pin) => void
  onDropoffChange: (pin: Pin) => void
  hidePickup?: boolean
  height?: number
  pickupLabel?: string
  dropoffLabel?: string
}

/** One map for both route pins; a Pickup | Drop-off switch picks which pin taps and GPS set. */
export function RoutePinPicker({
  pickup,
  dropoff,
  onPickupChange,
  onDropoffChange,
  hidePickup = false,
  height = 220,
  pickupLabel = 'Pickup',
  dropoffLabel = 'Drop-off',
}: RoutePinPickerProps) {
  const [chosen, setChosen] = useState<'pickup' | 'dropoff'>(pickup ? 'dropoff' : 'pickup')
  const selected = hidePickup ? 'dropoff' : chosen
  const value = selected === 'pickup' ? pickup : dropoff
  const setValue = (pin: Pin) => {
    if (selected === 'pickup') {
      onPickupChange(pin)
      // After the first pickup, the next tap should place the drop-off.
      if (!hidePickup && !pickup && !dropoff) setChosen('dropoff')
    } else onDropoffChange(pin)
  }
  const { locate, locating, locationError } = useLocate((lat, lng) =>
    setValue({ lat, lng, label: value?.label ?? null }),
  )
  const centre = value ?? (selected === 'pickup' ? dropoff : pickup) ?? DEFAULT_PIN

  function marker(pin: Pin | null, icon: L.DivIcon, onChange: (pin: Pin) => void) {
    return pin ? (
      <Marker
        position={[pin.lat, pin.lng]}
        icon={icon}
        draggable
        eventHandlers={{
          dragend(event) {
            const { lat, lng } = (event.target as L.Marker).getLatLng()
            onChange({ lat, lng, label: pin.label ?? null })
          },
        }}
      />
    ) : null
  }

  return (
    <div className="flex flex-col gap-2">
      {hidePickup ? null : (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
          {([['pickup', pickupLabel], ['dropoff', dropoffLabel]] as const).map(([key, text]) => (
            <button
              key={key}
              type="button"
              aria-pressed={selected === key}
              onClick={() => setChosen(key)}
              className={cn(
                'h-11 rounded-lg px-3 text-sm font-semibold',
                selected === key ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground',
              )}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      <PinSearch onPick={setValue} />
      <div className="kanto-map isolate relative overflow-hidden rounded-2xl border border-border bg-secondary shadow-card" style={{ height }}>
        <MapContainer
          center={[centre.lat, centre.lng]}
          zoom={15}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <MapTiles />
          <ClickToPin onChange={(pin) => setValue({ ...pin, label: value?.label ?? null })} />
          {hidePickup ? null : marker(pickup, pinIcon, onPickupChange)}
          {marker(dropoff, hidePickup ? pinIcon : dropoffPinIcon, onDropoffChange)}
          <RecenterOnValue value={value} />
        </MapContainer>
      </div>
      <PinPlaceCard value={value} />
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={locate} disabled={locating}>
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
      <Input
        value={value?.label ?? ''}
        maxLength={255}
        placeholder="Landmark or short label (e.g. Bamban public market)"
        aria-label={`${selected === 'pickup' ? pickupLabel : dropoffLabel} label`}
        onChange={(event) => {
          if (!value) return
          setValue({ ...value, label: event.target.value })
        }}
        disabled={!value}
      />
    </div>
  )
}
