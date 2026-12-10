import { useState } from 'react'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { VENUE_COPY, type VenueKind } from '@/lib/venue'
import type { Pin } from '@/types'

type Source = 'home' | 'custom' | 'none'

/** Where a booking, order or gig happens. Starts at the home pin when the account has one. */
export function VenuePinField({
  kind,
  homePin,
  value,
  onChange,
  saveAsHome,
  onSaveAsHomeChange,
  allowBlank = false,
}: {
  kind: VenueKind
  homePin: Pin | null
  value: Pin | null
  onChange: (pin: Pin | null) => void
  saveAsHome: boolean
  onSaveAsHomeChange: (on: boolean) => void
  allowBlank?: boolean
}) {
  const [source, setSource] = useState<Source>(homePin ? 'home' : allowBlank ? 'none' : 'custom')
  const [customPin, setCustomPin] = useState<Pin | null>(homePin ? null : value)
  const copy = VENUE_COPY[kind]

  function choose(next: Source) {
    setSource(next)
    onChange(next === 'home' ? homePin : next === 'custom' ? customPin : null)
  }

  const options: { key: Source; label: string; disabled?: boolean }[] = [
    { key: 'home', label: 'Use my home pin', disabled: !homePin },
    { key: 'custom', label: kind === 'delivery' ? 'Pick another drop-off' : 'Pick another place' },
    ...(allowBlank ? [{ key: 'none' as const, label: 'No fixed place' }] : []),
  ]

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold">{copy.title}</legend>
      <p className="text-xs text-muted-foreground">{copy.help}</p>
      <div className={`grid gap-2 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={source === option.key}
            disabled={option.disabled}
            onClick={() => choose(option.key)}
            className={`min-h-11 rounded-xl border px-2 py-1.5 text-xs font-semibold disabled:opacity-50 ${source === option.key ? 'border-primary bg-primary/10 text-[var(--accent-ink)]' : 'border-border'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
      {source === 'custom' ? (
        <LocationPinPicker
          value={customPin}
          onChange={(pin) => {
            setCustomPin(pin)
            onChange(pin)
          }}
          height={160}
        />
      ) : null}
      {!homePin && value ? <SaveHomePinCheckbox checked={saveAsHome} onChange={onSaveAsHomeChange} /> : null}
    </fieldset>
  )
}

/** Shown when the account has no home pin and the user just picked a place. */
export function SaveHomePinCheckbox({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-[var(--primary)]"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      Save as my default home pin
    </label>
  )
}
