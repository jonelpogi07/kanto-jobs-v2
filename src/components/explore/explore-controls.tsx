import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LayoutGrid, SlidersHorizontal } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { LocationSelect } from '@/components/ui/location-select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { GIG_CATEGORIES, CATEGORY_LABELS, COMPENSATION_TYPE_LABELS, formatPeso, RATE_TYPE_LABELS, TIMING_LABELS, WEEKDAYS } from '@/lib/format'
import { LOCATIONS } from '@/lib/locations'
import { cn } from '@/lib/utils'
import type { JobCategory, JobTiming, CompensationType, GigsterRateType, LocationOption } from '@/types'

export function CategoryPills({
  value,
  onChange,
}: {
  value: JobCategory | undefined
  onChange: (v: JobCategory | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const items: { key: JobCategory | undefined; label: string }[] = [
    { key: undefined, label: 'All' },
    ...GIG_CATEGORIES.map((c) => ({ key: c, label: CATEGORY_LABELS[c] })),
  ]

  // Keep the active chip visible after picks from the sheet or filter drawer.
  useEffect(() => {
    rowRef.current?.querySelector<HTMLElement>('[data-active="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [value])

  function pick(next: JobCategory | undefined) {
    onChange(next)
    setOpen(false)
  }

  return (
    <div className="-mx-4 flex items-center gap-2 pl-4 pr-4">
      <div className="relative min-w-0 flex-1">
        <div
          ref={rowRef}
          className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 pr-8"
          role="group"
          aria-label="Categories"
        >
          {items.map(({ key, label }) => {
            const active = value === key
            return (
              <button
                key={label}
                type="button"
                data-active={active}
                aria-pressed={active}
                onClick={() => onChange(key)}
                className={cn(
                  'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  active
                    ? 'border-foreground bg-foreground text-background shadow-card'
                    : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
                )}
              >
                {label}
              </button>
            )
          })}
        </div>
        {/* Covers the scroller's -mx-1 overhang so no chip sliver reaches the All categories button. */}
        <div
          className="pointer-events-none absolute inset-y-0 -right-1 w-9 bg-gradient-to-l from-background to-transparent"
          aria-hidden="true"
        />
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="All categories"
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background hover:text-foreground"
      >
        <LayoutGrid className="size-4" aria-hidden="true" />
      </button>

      {createPortal(
        <BottomSheetModal isOpen={open} onClose={() => setOpen(false)} title="All Categories">
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-4">
          <button
            type="button"
            aria-pressed={value === undefined}
            onClick={() => pick(undefined)}
            className={cn(
              'h-11 w-full rounded-xl border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              value === undefined
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card text-foreground',
            )}
          >
            All categories
          </button>
          <div className="grid grid-cols-2 gap-2">
            {GIG_CATEGORIES.map((c) => {
              const active = value === c
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick(c)}
                  className={cn(
                    'min-h-11 rounded-xl border px-3 py-2 text-left text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    active
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : 'border-border bg-card text-foreground',
                  )}
                >
                  {CATEGORY_LABELS[c]}
                </button>
              )
            })}
          </div>
        </div>
        </BottomSheetModal>,
        document.body,
      )}
    </div>
  )
}

export interface FeedFilters {
  minPay: number | undefined
  availableDays: string[]
  rateType: GigsterRateType[]
  timing?: JobTiming[]
  compensationTypes?: CompensationType[]
  isNegotiable?: boolean
}

const PAY_MAX = 2000

export function FilterButton({
  filters,
  onChange,
  mode = 'gigs',
  location,
  onLocationChange,
  isAnyLocation = false,
  category,
  onCategoryChange,
}: {
  filters: FeedFilters
  onChange: (f: FeedFilters) => void
  mode?: 'gigs' | 'gigsters' | 'catalog'
  location?: LocationOption | null
  onLocationChange?: (loc: LocationOption | null) => void
  isAnyLocation?: boolean
  /** Shared category state, kept in sync with the chip bar. */
  category?: JobCategory
  onCategoryChange?: (category: JobCategory | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<JobCategory | undefined>(category)
  const locationValue = (loc: LocationOption | null) => (loc ? `${loc.barangay}|${loc.city}` : '')
  const [selectedLocation, setSelectedLocation] = useState<string>(locationValue(location ?? null))
  const [minPay, setMinPay] = useState(filters.minPay ?? 0)
  const [selectedDays, setSelectedDays] = useState<string[]>(filters.availableDays ?? [])
  const [selectedSchedule, setSelectedSchedule] = useState<JobTiming[]>(filters.timing ?? [])
  const [selectedCompensationTypes, setSelectedCompensationTypes] = useState<CompensationType[]>(filters.compensationTypes ?? [])
  const [isNegotiable, setIsNegotiable] = useState(filters.isNegotiable ?? false)
  const [selectedRateTypes, setSelectedRateTypes] = useState<GigsterRateType[]>(filters.rateType ?? [])
  const anytimeActive = selectedSchedule.length === 0
  const compensationAnyActive = selectedCompensationTypes.length === 0 || selectedCompensationTypes.length === 2
  const rateTypeAnyActive = selectedRateTypes.length === 0 || selectedRateTypes.length >= 2
  const activeCount =
    Number(mode !== 'catalog' && category != null) +
    Number(mode === 'gigs' && filters.minPay != null) +
    Number(location !== null) +
    Number(mode === 'gigsters' && selectedDays.length > 0) +
    Number(mode === 'gigsters' && filters.rateType.length > 0) +
    Number(mode === 'gigs' && (filters.timing?.length ?? 0) > 0) +
    Number(mode === 'gigs' && !compensationAnyActive) +
    Number(mode === 'gigs' && filters.isNegotiable)

  function toggleDay(day: string) {
    setSelectedDays((prev) => {
      const next = prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
      if (next.length === 0 || next.length >= WEEKDAYS.length) return []
      return next
    })
  }

  function toggleCompensationType(type: CompensationType) {
    setSelectedCompensationTypes((prev) => {
      const next = prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
      if (next.length === 0 || next.length >= 2) return []
      return next
    })
  }

  function toggleRateType(value: GigsterRateType) {
    setSelectedRateTypes((prev) => {
      const next = prev.includes(value) ? prev.filter((t) => t !== value) : [...prev, value]
      if (next.length === 0 || next.length >= 2) return []
      return next
    })
  }

  function openSheet() {
    setSelectedCategory(category)
    setMinPay(filters.minPay ?? 0)
    setSelectedDays(filters.availableDays ?? [])
    setSelectedSchedule(filters.timing ?? [])
    setSelectedCompensationTypes(filters.compensationTypes ?? [])
    setSelectedRateTypes(filters.rateType ?? [])
    setIsNegotiable(filters.isNegotiable ?? false)
    setSelectedLocation(isAnyLocation ? '' : locationValue(location ?? null))
    setOpen(true)
  }

  function apply() {
    if (mode !== 'catalog') onCategoryChange?.(selectedCategory)
    onChange({
      minPay: mode === 'gigs' && minPay > 0 ? minPay : undefined,
      availableDays: selectedDays.length > 0 ? selectedDays : [],
      rateType: mode === 'gigsters' && !rateTypeAnyActive ? selectedRateTypes : [],
      timing: mode === 'gigs' ? selectedSchedule : filters.timing,
      compensationTypes: mode === 'gigs' && !compensationAnyActive ? selectedCompensationTypes : undefined,
      isNegotiable: mode === 'gigs' && isNegotiable ? true : undefined,
    })
    setOpen(false)
    const appliedLocation = isAnyLocation ? '' : locationValue(location ?? null)
    if (onLocationChange && selectedLocation !== appliedLocation) {
      if (selectedLocation === '') {
        onLocationChange(null)
        return
      }
      const [barangay, city] = selectedLocation.split('|')
      const opt = LOCATIONS.find((o) => o.barangay === barangay && o.city === city)
      if (opt) onLocationChange(opt)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        className={cn(
          'relative flex size-11 shrink-0 items-center justify-center rounded-xl border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
          activeCount ? 'border-[var(--accent-ink)] text-[var(--accent-ink)]' : 'border-border text-foreground',
        )}
        aria-label={`Filters${activeCount ? ` (${activeCount} active)` : ''}`}
      >
        <SlidersHorizontal className="size-5" aria-hidden="true" />
        {activeCount ? (
          <span className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
            {activeCount}
          </span>
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-md max-h-[85dvh] gap-0 overflow-hidden rounded-t-3xl p-0">
          <SheetHeader className="shrink-0 border-b border-border">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>
              {mode === 'gigsters'
                ? 'Narrow down gigsters by availability.'
                : mode === 'catalog'
                  ? 'Narrow down catalogs by location.'
                  : 'Narrow down gigs by pay and schedule.'}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-4">
            {onLocationChange ? (
              <div className="flex min-w-0 flex-col gap-3">
                <label htmlFor="filter-location" className="text-sm font-semibold">
                  Location
                </label>
                <LocationSelect
                  id="filter-location"
                  value={selectedLocation}
                  onValueChange={setSelectedLocation}
                  includeAll
                  allLabel="Any location"
                  ariaLabel="Location"
                  className="h-11 rounded-2xl"
                />
              </div>
            ) : null}
            {mode !== 'catalog' && onCategoryChange ? (
              <div className="flex flex-col gap-3">
                <span id="filter-category-label" className="text-sm font-semibold">
                  Category
                </span>
                <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="filter-category-label">
                  <button
                    type="button"
                    aria-pressed={selectedCategory === undefined}
                    onClick={() => setSelectedCategory(undefined)}
                    className={cn(
                      'col-span-2 h-10 rounded-xl border px-3 text-left text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                      selectedCategory === undefined
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-border bg-card text-foreground',
                    )}
                  >
                    All categories
                  </button>
                  {GIG_CATEGORIES.map((c) => {
                    const active = selectedCategory === c
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedCategory(c)}
                        className={cn(
                          'min-h-10 rounded-xl border px-3 py-2 text-left text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                          active
                            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-border bg-card text-foreground',
                        )}
                      >
                        {CATEGORY_LABELS[c]}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}
            {mode === 'gigs' ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span id="pay-label" className="text-sm font-semibold">
                    Minimum pay
                  </span>
                  <span className="text-sm font-bold text-success">
                    {minPay > 0 ? `${formatPeso(minPay)}+` : 'Any amount'}
                  </span>
                </div>
                <Slider
                  aria-labelledby="pay-label"
                  aria-label="Minimum pay filter"
                  aria-valuetext={minPay > 0 ? `${formatPeso(minPay)}` : 'Any amount'}
                  min={0}
                  max={PAY_MAX}
                  step={50}
                  value={minPay}
                  onValueChange={(v) => setMinPay(Array.isArray(v) ? v[0] : v)}
                />
              </div>
            ) : null}
            {mode === 'gigs' ? (
              <>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span id="schedule-label" className="text-sm font-semibold">
                      Schedule
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedSchedule([])}
                      className={cn(
                        'shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        anytimeActive
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-border bg-card text-muted-foreground hover:border-foreground/30',
                      )}
                      aria-pressed={anytimeActive}
                    >
                      Any time
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-labelledby="schedule-label">
                    {([
                      { value: 'URGENT', label: TIMING_LABELS['URGENT'] },
                      { value: 'SCHEDULED', label: TIMING_LABELS['SCHEDULED'] },
                      { value: 'FLEXIBLE', label: TIMING_LABELS['FLEXIBLE'] },
                    ] as const).map(({ value, label }) => {
                      const active = selectedSchedule.includes(value)
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedSchedule((prev) => {
                              const next = prev.includes(value)
                                ? prev.filter((s) => s !== value)
                                : [...prev, value]
                              if (next.length === 0 || next.length >= 3) return []
                              return next
                            })
                          }}
                          className={cn(
                            'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)] dark:bg-[var(--accent-soft)] dark:border-[var(--accent-border)] dark:text-[var(--accent-ink)] font-medium'
                              : 'border-border bg-card text-foreground',
                          )}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span id="compensation-label" className="text-sm font-semibold">
                      Rate type
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedCompensationTypes([])}
                      className={cn(
                        'shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        compensationAnyActive
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-border bg-card text-muted-foreground hover:border-foreground/30',
                      )}
                      aria-pressed={compensationAnyActive}
                    >
                      Any
                    </button>
                  </div>
<div className="flex flex-nowrap gap-1" role="group" aria-labelledby="compensation-label">
                    {(['FIXED', 'HOURLY'] as const).map((value) => {
                      const label = COMPENSATION_TYPE_LABELS[value]
                      const active = selectedCompensationTypes.includes(value)
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleCompensationType(value)}
                          className={cn(
                            'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)] dark:bg-[var(--accent-soft)] dark:border-[var(--accent-border)] dark:text-[var(--accent-ink)] font-medium'
                              : 'border-border bg-card text-foreground',
                          )}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
<div className="flex items-center justify-between gap-3">
                        <div className="flex flex-col">
                          <span id="negotiable-filter-label" className="text-sm font-medium text-foreground">Negotiable rate</span>
                          <span className="text-xs text-muted-foreground">Show only gigs open to counter-offers</span>
                        </div>
                        <ToggleSwitch
                          aria-labelledby="negotiable-filter-label"
                          checked={isNegotiable}
                          onChange={setIsNegotiable}
                        />
                      </div>
                 </div>
              </>
            ) : null}
            {mode === 'gigsters' ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span id="days-label" className="text-sm font-semibold">
                  Available days
                </span>
              <button
                type="button"
                onClick={() => setSelectedDays([])}
                className={cn(
                  'shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  selectedDays.length === 0
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-border bg-card text-muted-foreground hover:border-foreground/30',
                )}
                aria-pressed={selectedDays.length === 0}
              >
                Anytime
              </button>
            </div>
            <div className="flex flex-nowrap gap-1" role="group" aria-labelledby="days-label">
              {WEEKDAYS.map((day) => {
                const active = selectedDays.includes(day)
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={cn(
                      'shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                        : 'border-border bg-card text-foreground hover:border-foreground/30',
                    )}
                    aria-pressed={active}
                  >
                    {day}
                  </button>
                )
              })}
              </div>
            </div>
          ) : null}
            {mode === 'gigsters' ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span id="rate-type-label" className="text-sm font-semibold">
                  Rate type
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRateTypes([])}
                  className={cn(
                    'shrink-0 rounded-full border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    rateTypeAnyActive
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                      : 'border-border bg-card text-muted-foreground hover:border-foreground/30',
                  )}
                  aria-pressed={rateTypeAnyActive}
                >
                  Any
                </button>
              </div>
              <div className="flex flex-nowrap gap-1" role="group" aria-labelledby="rate-type-label">
                {(['hourly', 'per_gig'] as const).map((value) => {
                  const active = selectedRateTypes.includes(value)
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleRateType(value)}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        active
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)] dark:bg-[var(--accent-soft)] dark:border-[var(--accent-border)] dark:text-[var(--accent-ink)] font-medium'
                          : 'border-border bg-card text-foreground',
                      )}
                    >
                      {RATE_TYPE_LABELS[value]}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
          </div>
          <div className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  setMinPay(0)
                  setSelectedDays([])
                  setSelectedSchedule([])
                  setSelectedCompensationTypes([])
                  setSelectedRateTypes([])
                  setIsNegotiable(false)
                  setSelectedLocation('')
                  setSelectedCategory(undefined)
                  if (mode !== 'catalog') onCategoryChange?.(undefined)
                  onChange({
                    minPay: undefined,
                    availableDays: [],
                    rateType: [],
                    timing: [],
                    compensationTypes: undefined,
                    isNegotiable: undefined,
                  })
                  if (onLocationChange) onLocationChange(null)
                }}
              >
                Reset
              </Button>
              <Button className="h-11 font-bold" onClick={apply}>
                {mode === 'gigsters' ? 'Show gigsters' : mode === 'catalog' ? 'Show results' : 'Show gigs'}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
