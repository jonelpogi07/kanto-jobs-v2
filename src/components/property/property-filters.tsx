import { useState } from 'react'
import { Minus, Plus, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { LocationSelect } from '@/components/ui/location-select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS, formatPeso } from '@/lib/format'
import { LOCATIONS } from '@/lib/locations'
import { cn } from '@/lib/utils'
import type { LocationOption, PropertyDTO, PropertyType } from '@/types'

export type PropertySort = 'RECOMMENDED' | 'PRICE' | 'RATING'

export interface PropertyFilters {
  type: PropertyType | undefined
  location: LocationOption | null
  /** ISO dates, or ''. Both are needed for availability to apply. */
  checkIn: string
  checkOut: string
  guests: number
  maxPrice: number | null
  sort: PropertySort
}

export const DEFAULT_PROPERTY_FILTERS: PropertyFilters = {
  type: undefined,
  location: null,
  checkIn: '',
  checkOut: '',
  guests: 1,
  maxPrice: null,
  sort: 'RECOMMENDED',
}

/** Most guests the stay search accepts; the booking still checks each room's limit. */
const MAX_GUESTS = 16
const PRICE_MAX = 5000

const SORTS: { value: PropertySort; label: string }[] = [
  { value: 'RECOMMENDED', label: 'Recommended' },
  { value: 'PRICE', label: 'Lowest price' },
  { value: 'RATING', label: 'Top rated' },
]

const locationKey = (loc: LocationOption | null) => (loc ? `${loc.barangay}|${loc.city}` : '')
const datesSet = (f: PropertyFilters) => Boolean(f.checkIn || f.checkOut)

/** Price and order are applied here; type, place, dates and guests are the server's. */
export function applyPropertyFilters(list: PropertyDTO[], f: PropertyFilters): PropertyDTO[] {
  const kept = f.maxPrice == null ? list : list.filter((p) => p.fromPrice != null && p.fromPrice <= f.maxPrice!)
  if (f.sort === 'RECOMMENDED') return kept
  const by: Record<Exclude<PropertySort, 'RECOMMENDED'>, (a: PropertyDTO, b: PropertyDTO) => number> = {
    PRICE: (a, b) => (a.fromPrice ?? Infinity) - (b.fromPrice ?? Infinity),
    RATING: (a, b) => b.ratingAverage - a.ratingAverage || b.ratingCount - a.ratingCount,
  }
  return [...kept].sort(by[f.sort])
}

export function countActivePropertyFilters(f: PropertyFilters): number {
  return (
    Number(f.type != null) +
    Number(f.location != null) +
    Number(datesSet(f)) +
    Number(f.guests > 1) +
    Number(f.maxPrice != null) +
    Number(f.sort !== 'RECOMMENDED')
  )
}

const shortDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d))
}

/** Removable summaries of what the sheet applied, so a hidden filter never silently thins the list. */
export function PropertyActiveFilters({ filters, onChange }: { filters: PropertyFilters; onChange: (f: PropertyFilters) => void }) {
  const items: { key: string; label: string; clear: Partial<PropertyFilters> }[] = []
  if (datesSet(filters)) {
    const label = filters.checkIn && filters.checkOut ? `${shortDate(filters.checkIn)} – ${shortDate(filters.checkOut)}` : filters.checkIn ? `From ${shortDate(filters.checkIn)}` : `Until ${shortDate(filters.checkOut)}`
    items.push({ key: 'dates', label, clear: { checkIn: '', checkOut: '' } })
  }
  if (filters.guests > 1) items.push({ key: 'guests', label: `${filters.guests} guests`, clear: { guests: 1 } })
  if (filters.location) items.push({ key: 'location', label: filters.location.barangay, clear: { location: null } })
  if (filters.maxPrice != null) items.push({ key: 'price', label: `Up to ${formatPeso(filters.maxPrice)}`, clear: { maxPrice: null } })
  if (filters.sort !== 'RECOMMENDED') {
    items.push({ key: 'sort', label: SORTS.find((s) => s.value === filters.sort)!.label, clear: { sort: 'RECOMMENDED' } })
  }
  if (items.length === 0) return null
  return (
    <ul className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4" aria-label="Active filters">
      {items.map((item) => (
        <li key={item.key} className="shrink-0">
          <button
            type="button"
            onClick={() => onChange({ ...filters, ...item.clear })}
            aria-label={`Remove filter: ${item.label}`}
            className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] pr-2 pl-3 text-xs font-semibold whitespace-nowrap text-[var(--accent-ink)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {item.label}
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        active ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]' : 'border-border bg-card text-foreground',
      )}
    >
      {children}
    </button>
  )
}

const stepper =
  'flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground outline-none transition-[transform,background-color,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:opacity-35 motion-reduce:transition-none'

export function PropertyFilterButton({
  filters,
  onChange,
  todayKey,
}: {
  filters: PropertyFilters
  onChange: (f: PropertyFilters) => void
  todayKey: string
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(filters)
  const active = countActivePropertyFilters(filters)
  const set = (patch: Partial<PropertyFilters>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDraft(filters)
          setOpen(true)
        }}
        className={cn(
          'relative flex size-11 shrink-0 items-center justify-center rounded-xl border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
          active ? 'border-[var(--accent-ink)] text-[var(--accent-ink)]' : 'border-border text-foreground',
        )}
        aria-label={`Filters${active ? ` (${active} active)` : ''}`}
      >
        <SlidersHorizontal className="size-5" aria-hidden="true" />
        {active ? (
          <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
            {active}
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-md max-h-[85dvh] gap-0 overflow-hidden rounded-t-3xl p-0">
          <SheetHeader className="shrink-0 border-b border-border">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow down places to stay by dates, guests and price.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-4">
            <div className="flex min-w-0 flex-col gap-3">
              <label htmlFor="stay-filter-location" className="text-sm font-semibold">Location</label>
              <LocationSelect
                id="stay-filter-location"
                value={locationKey(draft.location)}
                onValueChange={(value) => {
                  const [barangay, city] = value.split('|')
                  set({ location: LOCATIONS.find((o) => o.barangay === barangay && o.city === city) ?? null })
                }}
                includeAll
                allLabel="Any location"
                ariaLabel="Location"
                className="h-11 rounded-2xl"
              />
            </div>

            <div className="flex flex-col gap-3">
              <span id="stay-type-label" className="text-sm font-semibold">Category</span>
              <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="stay-type-label">
                {[undefined, ...PROPERTY_TYPES].map((type) => {
                  const selected = draft.type === type
                  return (
                    <button
                      key={type ?? 'ALL'}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => set({ type })}
                      className={cn(
                        'min-h-10 rounded-xl border px-3 py-2 text-left text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        type === undefined && 'col-span-2',
                        selected
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-border bg-card text-foreground',
                      )}
                    >
                      {type ? PROPERTY_TYPE_LABELS[type] : 'All categories'}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Dates</span>
                {datesSet(draft) ? (
                  <button
                    type="button"
                    onClick={() => set({ checkIn: '', checkOut: '' })}
                    className="shrink-0 rounded-full border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    Clear dates
                  </button>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <DatePicker
                  aria-label="Check-in date"
                  value={draft.checkIn}
                  onChange={(next) =>
                    // A check-out on or before the new check-in is not a valid stay.
                    set({ checkIn: next, checkOut: next && draft.checkOut && draft.checkOut <= next ? '' : draft.checkOut })
                  }
                  placeholder="Check-in"
                  min={todayKey}
                  className="h-11 min-h-11 rounded-xl border-border"
                />
                <DatePicker
                  aria-label="Check-out date"
                  value={draft.checkOut}
                  onChange={(next) => set({ checkOut: next })}
                  placeholder="Check-out"
                  min={draft.checkIn || todayKey}
                  className="h-11 min-h-11 rounded-xl border-border"
                />
              </div>
              {datesSet(draft) && !(draft.checkIn && draft.checkOut) ? (
                <p className="text-xs text-muted-foreground">Pick both dates to see only places with rooms free.</p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span id="stay-guests-label" className="text-sm font-semibold">Guests</span>
                <span className="text-xs text-muted-foreground">Rooms that sleep this many</span>
              </div>
              <div className="flex items-center gap-3" role="group" aria-labelledby="stay-guests-label">
                <button
                  type="button"
                  onClick={() => set({ guests: Math.max(1, draft.guests - 1) })}
                  disabled={draft.guests <= 1}
                  aria-label="Remove one guest"
                  className={stepper}
                >
                  <Minus className="size-5" aria-hidden="true" />
                </button>
                <span aria-live="polite" className="w-6 text-center text-lg font-bold tabular-nums">{draft.guests}</span>
                <button
                  type="button"
                  onClick={() => set({ guests: Math.min(MAX_GUESTS, draft.guests + 1) })}
                  disabled={draft.guests >= MAX_GUESTS}
                  aria-label="Add one guest"
                  className={stepper}
                >
                  <Plus className="size-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span id="stay-price-label" className="text-sm font-semibold">Max price per night</span>
                <span className="text-sm font-bold text-success">{draft.maxPrice ? formatPeso(draft.maxPrice) : 'Any price'}</span>
              </div>
              <Slider
                aria-labelledby="stay-price-label"
                aria-valuetext={draft.maxPrice ? formatPeso(draft.maxPrice) : 'Any price'}
                min={0}
                max={PRICE_MAX}
                step={100}
                value={draft.maxPrice ?? 0}
                onValueChange={(v) => {
                  const price = Array.isArray(v) ? v[0] : v
                  set({ maxPrice: price > 0 ? price : null })
                }}
              />
              <p className="text-xs text-muted-foreground">Slide to 0 for any price.</p>
            </div>

            <div className="flex flex-col gap-3">
              <span id="stay-sort-label" className="text-sm font-semibold">Sort by</span>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="stay-sort-label">
                {SORTS.map((s) => (
                  <Chip key={s.value} active={draft.sort === s.value} onClick={() => set({ sort: s.value })}>
                    {s.label}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
          <div className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  onChange(DEFAULT_PROPERTY_FILTERS)
                  setOpen(false)
                }}
              >
                Reset
              </Button>
              <Button
                className="h-11 font-bold"
                onClick={() => {
                  onChange(draft)
                  setOpen(false)
                }}
              >
                Show stays
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
