import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { PAYMENT_LABELS, PAYMENT_METHODS, formatPeso } from '@/lib/format'
import { parseManilaDateTime } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { JobPostDTO, PaymentMethod, TricycleMode } from '@/types'

export type TricycleModeFilter = 'ALL' | TricycleMode
export type TricycleSort = 'ENDING' | 'FARE' | 'NEAREST'
export type TricycleStatusFilter = 'ALL' | 'ACTIVE' | 'DONE'
export type TricycleView = 'book' | 'drive'

export interface TricycleFilters {
  maxKm: number | null
  minFare: number | null
  timing: 'ASAP' | 'SCHEDULED' | null
  payments: PaymentMethod[]
  sort: TricycleSort
  /** Book view only: narrows "My tricycle gigs". */
  status: TricycleStatusFilter
}

export const DEFAULT_TRICYCLE_FILTERS: TricycleFilters = {
  maxKm: null,
  minFare: null,
  timing: null,
  payments: [],
  sort: 'ENDING',
  status: 'ALL',
}

const KM_MAX = 10
const FARE_MAX = 500

const MODE_PILLS: { value: TricycleModeFilter; label: string; hint?: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PASAKAY', label: 'Pasakay', hint: 'Passenger rides' },
  { value: 'PABILI', label: 'Pabili', hint: 'Buy & bring' },
  { value: 'PADELIVER', label: 'Padeliver', hint: 'Merchant orders' },
]

const STATUS_OPTIONS: { value: TricycleStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DONE', label: 'Finished' },
]

const SORTS: { value: TricycleSort; label: string }[] = [
  { value: 'ENDING', label: 'Ending soonest' },
  { value: 'FARE', label: 'Highest fare' },
  { value: 'NEAREST', label: 'Nearest' },
]

const time = (value: string | null | undefined) => (value ? parseManilaDateTime(value)?.getTime() ?? Infinity : Infinity)

/** A gig still being dispatched or driven, as opposed to one that has ended. */
export const isActiveTricycleGig = (job: JobPostDTO) => job.status === 'OPEN' || job.status === 'IN_PROGRESS'

/** Narrows the client's own gigs (Book view) by category and status. */
export function applyMyGigFilters(jobs: JobPostDTO[], mode: TricycleModeFilter, f: TricycleFilters): JobPostDTO[] {
  return jobs.filter(
    (job) =>
      (mode === 'ALL' || job.tricycleMode === mode) &&
      (f.status === 'ALL' || (f.status === 'ACTIVE') === isActiveTricycleGig(job)),
  )
}

/** Filters and sorts the driver feed in the app; the feed is at most one small page. */
export function applyTricycleFilters(jobs: JobPostDTO[], mode: TricycleModeFilter, f: TricycleFilters): JobPostDTO[] {
  const kept = jobs.filter(
    (job) =>
      (mode === 'ALL' || job.tricycleMode === mode) &&
      (f.maxKm == null || (job.distanceKm ?? Infinity) <= f.maxKm) &&
      (f.minFare == null || job.amount >= f.minFare) &&
      (f.timing == null || (f.timing === 'SCHEDULED') === (job.timing === 'SCHEDULED')) &&
      (f.payments.length === 0 || job.paymentMethods.some((p) => f.payments.includes(p))),
  )
  const by: Record<TricycleSort, (a: JobPostDTO, b: JobPostDTO) => number> = {
    ENDING: (a, b) => time(a.dispatchExpiresAt) - time(b.dispatchExpiresAt),
    FARE: (a, b) => b.amount - a.amount,
    NEAREST: (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity),
  }
  return [...kept].sort(by[f.sort])
}

/** Counts what the sheet can change for this view; the category counts like it does on the other tabs. */
export function countActiveTricycleFilters(f: TricycleFilters, view: TricycleView, mode: TricycleModeFilter): number {
  const own =
    view === 'book'
      ? Number(f.status !== 'ALL')
      : Number(f.maxKm != null) + Number(f.minFare != null) + Number(f.timing != null) + Number(f.payments.length > 0) + Number(f.sort !== 'ENDING')
  return own + Number(mode !== 'ALL')
}

/**
 * The Tricycle header row: just the category pills, with the scroll fade the other tabs use.
 * It sits where other tabs keep their category pills, so the header keeps one
 * height across tabs and swiping between them never shifts the page.
 */
export function TricycleHeaderRow({
  mode,
  onModeChange,
}: {
  mode: TricycleModeFilter
  onModeChange: (mode: TricycleModeFilter) => void
}) {
  return (
    // min-h-11 = the pill row's height (h-9 + py-1), so this row matches the other tabs.
    <div className="relative flex min-h-11 items-center">
      <div className="min-w-0 flex-1">
        <TricycleModePills value={mode} onChange={onModeChange} />
      </div>
      <div className="pointer-events-none absolute inset-y-0 -right-1 w-8 bg-gradient-to-l from-background to-transparent" aria-hidden="true" />
    </div>
  )
}

/** Book | Drive switch, shown at the top of the Tricycle tab content. */
export function TricycleViewToggle({ view, onViewChange }: { view: TricycleView; onViewChange: (view: TricycleView) => void }) {
  return (
    <div role="tablist" aria-label="Book or drive" className="grid grid-cols-2 gap-0.5 rounded-full border border-border bg-secondary p-0.5">
      {(['book', 'drive'] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={view === v}
          onClick={() => onViewChange(v)}
          className={cn(
            'h-9 rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            view === v ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {v === 'book' ? 'Book' : 'Drive'}
        </button>
      ))}
    </div>
  )
}

export function TricycleModePills({ value, onChange }: { value: TricycleModeFilter; onChange: (mode: TricycleModeFilter) => void }) {
  return (
    <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 pr-6" role="group" aria-label="Tricycle categories">
      {MODE_PILLS.map((pill) => {
        const active = value === pill.value
        return (
          <button
            key={pill.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(pill.value)}
            className={cn(
              'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              active
                ? 'border-foreground bg-foreground text-background shadow-card'
                : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
            )}
          >
            {pill.label}
          </button>
        )
      })}
    </div>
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

export function TricycleFilterButton({
  view,
  mode,
  onModeChange,
  filters,
  onChange,
}: {
  view: TricycleView
  mode: TricycleModeFilter
  onModeChange: (mode: TricycleModeFilter) => void
  filters: TricycleFilters
  onChange: (f: TricycleFilters) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(filters)
  const [draftMode, setDraftMode] = useState(mode)
  const active = countActiveTricycleFilters(filters, view, mode)
  const set = (patch: Partial<TricycleFilters>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDraft(filters)
          setDraftMode(mode)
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
            <SheetDescription>
              {view === 'book' ? 'Narrow down your tricycle gigs.' : 'Narrow down gigs offered to your TODA.'}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-4">
            <div className="flex flex-col gap-3">
              <span id="tri-category-label" className="text-sm font-semibold">Category</span>
              <div className="grid grid-cols-2 gap-2" role="group" aria-labelledby="tri-category-label">
                {MODE_PILLS.map((pill) => {
                  const selected = draftMode === pill.value
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDraftMode(pill.value)}
                      className={cn(
                        'flex min-h-10 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        pill.value === 'ALL' && 'col-span-2',
                        selected
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                          : 'border-border bg-card text-foreground',
                      )}
                    >
                      <span className="text-xs font-semibold">{pill.value === 'ALL' ? 'All categories' : pill.label}</span>
                      {pill.hint ? <span className="text-[11px] font-normal opacity-70">{pill.hint}</span> : null}
                    </button>
                  )
                })}
              </div>
            </div>

            {view === 'book' ? (
              <div className="flex flex-col gap-3">
                <span id="tri-status-label" className="text-sm font-semibold">Status</span>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="tri-status-label">
                  {STATUS_OPTIONS.map((o) => (
                    <Chip key={o.value} active={draft.status === o.value} onClick={() => set({ status: o.value })}>
                      {o.label}
                    </Chip>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span id="tri-km-label" className="text-sm font-semibold">Max distance from your TODA</span>
                    <span className="text-sm font-bold text-[var(--accent-ink)]">{draft.maxKm ? `${draft.maxKm} km` : 'Any distance'}</span>
                  </div>
                  <Slider
                    aria-labelledby="tri-km-label"
                    aria-valuetext={draft.maxKm ? `${draft.maxKm} km` : 'Any distance'}
                    min={0}
                    max={KM_MAX}
                    step={1}
                    value={draft.maxKm ?? 0}
                    onValueChange={(v) => {
                      const km = Array.isArray(v) ? v[0] : v
                      set({ maxKm: km > 0 ? km : null })
                    }}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span id="tri-fare-label" className="text-sm font-semibold">Minimum fare</span>
                    <span className="text-sm font-bold text-success">{draft.minFare ? `${formatPeso(draft.minFare)}+` : 'Any amount'}</span>
                  </div>
                  <Slider
                    aria-labelledby="tri-fare-label"
                    aria-valuetext={draft.minFare ? formatPeso(draft.minFare) : 'Any amount'}
                    min={0}
                    max={FARE_MAX}
                    step={10}
                    value={draft.minFare ?? 0}
                    onValueChange={(v) => {
                      const fare = Array.isArray(v) ? v[0] : v
                      set({ minFare: fare > 0 ? fare : null })
                    }}
                  />
                </div>

                <div className="flex flex-col gap-3">
                  <span id="tri-timing-label" className="text-sm font-semibold">Timing</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-labelledby="tri-timing-label">
                    <Chip active={draft.timing == null} onClick={() => set({ timing: null })}>Any time</Chip>
                    <Chip active={draft.timing === 'ASAP'} onClick={() => set({ timing: 'ASAP' })}>ASAP</Chip>
                    <Chip active={draft.timing === 'SCHEDULED'} onClick={() => set({ timing: 'SCHEDULED' })}>Scheduled</Chip>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <span id="tri-pay-label" className="text-sm font-semibold">Payment</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-labelledby="tri-pay-label">
                    <Chip active={draft.payments.length === 0} onClick={() => set({ payments: [] })}>Any</Chip>
                    {PAYMENT_METHODS.map((method) => (
                      <Chip
                        key={method}
                        active={draft.payments.includes(method)}
                        onClick={() =>
                          set({
                            payments: draft.payments.includes(method)
                              ? draft.payments.filter((p) => p !== method)
                              : [...draft.payments, method],
                          })
                        }
                      >
                        {PAYMENT_LABELS[method]}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <span id="tri-sort-label" className="text-sm font-semibold">Sort by</span>
                  <div className="flex flex-wrap gap-2" role="group" aria-labelledby="tri-sort-label">
                    {SORTS.map((s) => (
                      <Chip key={s.value} active={draft.sort === s.value} onClick={() => set({ sort: s.value })}>
                        {s.label}
                      </Chip>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => {
                  onChange(DEFAULT_TRICYCLE_FILTERS)
                  onModeChange('ALL')
                  setOpen(false)
                }}
              >
                Reset
              </Button>
              <Button
                className="h-11 font-bold"
                onClick={() => {
                  onChange(draft)
                  onModeChange(draftMode)
                  setOpen(false)
                }}
              >
                Show gigs
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
