import { useEffect, useState } from 'react'
import { Loader2, MapPin, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { describePin, nearbyPhoto, searchPlaces, type Place } from '@/lib/places'
import type { Pin } from '@/types'

/** Runs `task` 500 ms after `key` stops changing; aborts the previous run. */
function useDebounced<T>(key: string, task: (signal: AbortSignal) => Promise<T>, enabled: boolean) {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({ key: '', data: null, failed: false })
  useEffect(() => {
    if (!enabled) return
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      task(ctrl.signal)
        .then((data) => setState({ key, data, failed: false }))
        .catch(() => !ctrl.signal.aborted && setState({ key, data: null, failed: true }))
    }, 500)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
    // task is recreated every render; `key` is what identifies the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled])
  const current = enabled && state.key === key
  return { data: current ? state.data : null, failed: current && state.failed, loading: enabled && !current }
}

/** Search box over OpenStreetMap: buildings, businesses, roads and barangays. Picking a result moves the pin there. */
export function PinSearch({ onPick }: { onPick: (pin: Pin) => void }) {
  const [text, setText] = useState('')
  // Nominatim forbids search-as-you-type, so only a submitted query is searched.
  const [q, setQ] = useState('')
  const { data, loading, failed } = useDebounced<Place[]>(q, (s) => searchPlaces(q, s), q.length >= 3)

  const pick = (p: Place) => {
    onPick({ lat: p.lat, lng: p.lng, label: p.name.slice(0, 255) })
    setText('')
    setQ('')
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        value={text}
        onChange={(e) => { setText(e.target.value); if (!e.target.value.trim()) setQ('') }}
        placeholder="Search a place, road or barangay, then press Enter"
        aria-label="Search a place"
        className="pl-9"
        enterKeyHint="search"
        // Not a <form>: this box sits inside booking forms, and Enter must search, not submit them.
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.stopPropagation()
          setQ(text.trim())
        }}
      />
      {q.length >= 3 ? (
        <ul className="absolute inset-x-0 top-full z-[1100] mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-card shadow-float">
          {loading ? (
            <li className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Searching…
            </li>
          ) : failed ? (
            <li className="px-3 py-3 text-sm text-muted-foreground">Search isn't available right now. Tap the map instead.</li>
          ) : data?.length ? (
            data.map((p, i) => (
              <li key={`${p.lat},${p.lng},${i}`}>
                <button type="button" onClick={() => pick(p)} className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-secondary">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    {p.address ? <span className="block truncate text-xs text-muted-foreground">{p.address}</span> : null}
                  </span>
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-3 text-sm text-muted-foreground">No places found.</li>
          )}
        </ul>
      ) : null}
    </div>
  )
}

/** What is at the pin: name, street, barangay and a nearby street photo, so people can tell they tapped the right spot. */
export function PinPlaceCard({ value }: { value: Pin | null }) {
  const key = value ? `${value.lat.toFixed(5)},${value.lng.toFixed(5)}` : ''
  const place = useDebounced<Place | null>(key, (s) => describePin(value!.lat, value!.lng, s), !!value)
  const photo = useDebounced<string | null>(key, (s) => nearbyPhoto(value!.lat, value!.lng, s), !!value)
  if (!value) return null

  return (
    <div className="flex items-stretch gap-3 overflow-hidden rounded-2xl border border-border bg-card">
      {photo.data ? (
        <img src={photo.data} alt="Street view near the pin" loading="lazy" className="h-24 w-28 shrink-0 object-cover" />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3 py-2.5">
        {place.loading ? (
          <span className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Finding this spot…
          </span>
        ) : place.data ? (
          <>
            <span className="truncate text-sm font-bold">{place.data.name}</span>
            {place.data.address ? <span className="text-xs text-muted-foreground">{place.data.address}</span> : null}
          </>
        ) : (
          <span className="text-sm text-muted-foreground">No address found for this spot. Check the pin on the map.</span>
        )}
      </div>
    </div>
  )
}
