import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2, SearchX, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { AdminDateRangeFilter, describeAdminDateRange, type AdminDateRangeValue } from '@/components/admin/AdminDateRangeFilter'
import { useRiderHistory, useRiderSummary } from '@/hooks/use-api'
import { presetToDayRange } from '@/lib/date-range-presets'
import { formatManilaDateTime } from '@/lib/date-time'
import { formatPeso } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import type { RiderHistoryItem, RiderHistoryStatus, RiderPaymentMethod } from '@/types'

type HistorySort = 'newest' | 'fee'

export interface HistoryFilters {
  range: AdminDateRangeValue
  status: RiderHistoryStatus | null
  sort: HistorySort
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  range: { preset: 'THIS_MONTH', startDate: '', endDate: '' },
  status: null,
  sort: 'newest',
}

const STATUS_OPTIONS: readonly { value: RiderHistoryStatus | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'REJECTED_BY_MERCHANT', label: 'Rejected by store' },
]
const STATUS_LABEL: Record<RiderHistoryStatus, string> = {
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  REJECTED_BY_MERCHANT: 'Rejected by store',
}
const SORT_OPTIONS: readonly { value: HistorySort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'fee', label: 'Highest fee' },
]

function activeCount(f: HistoryFilters) {
  return Number(f.range.preset !== DEFAULT_HISTORY_FILTERS.range.preset)
    + Number(f.status !== null)
    + Number(f.sort !== 'newest')
}

function periodParams(f: HistoryFilters, payment: RiderPaymentMethod | null) {
  const { from, to } = presetToDayRange(f.range.preset, f.range)
  return { from, to, payment: payment ?? undefined }
}

/** Filter button for the Explore header, beside the search. */
export function RiderHistoryFilterButton({ filters, onChange }: { filters: HistoryFilters; onChange: (f: HistoryFilters) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(filters)
  const active = activeCount(filters)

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
        aria-label={`Delivery history filters${active ? ` (${active} active)` : ''}`}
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
            <SheetDescription>Narrow down your delivery history and earnings.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-4">
            <div className="flex flex-col gap-3">
              <span className="text-sm font-semibold">Period</span>
              <AdminDateRangeFilter value={draft.range} onChange={(range) => setDraft((d) => ({ ...d, range }))} />
            </div>
            <div className="flex flex-col gap-3">
              <span id="history-status-label" className="text-sm font-semibold">Status</span>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="history-status-label">
                {STATUS_OPTIONS.map((o) => (
                  <Chip key={o.label} active={draft.status === o.value} onClick={() => setDraft((d) => ({ ...d, status: o.value }))}>{o.label}</Chip>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <span id="history-sort-label" className="text-sm font-semibold">Sort by</span>
              <div className="flex flex-wrap gap-2" role="group" aria-labelledby="history-sort-label">
                {SORT_OPTIONS.map((o) => (
                  <Chip key={o.value} active={draft.sort === o.value} onClick={() => setDraft((d) => ({ ...d, sort: o.value }))}>{o.label}</Chip>
                ))}
              </div>
            </div>
          </div>
          <div className="shrink-0 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="h-11" onClick={() => { onChange(DEFAULT_HISTORY_FILTERS); setOpen(false) }}>Reset</Button>
              <Button className="h-11 font-bold" onClick={() => { onChange(draft); setOpen(false) }}>Apply</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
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

/** Earnings, delivered, km and cancelled for the chosen period. Ignores search and status. */
export function RiderSummaryCard({ filters, payment }: { filters: HistoryFilters; payment: RiderPaymentMethod | null }) {
  const { data, error } = useRiderSummary(periodParams(filters, payment))
  const stat = (label: string, value: string) => (
    <div className="min-w-0">
      <p className="truncate text-sm font-bold tabular-nums">{value}</p>
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
    </div>
  )
  return (
    <section aria-label="Earnings summary" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{describeAdminDateRange(filters.range)}</p>
      {error && !data ? (
        <p className="text-sm text-muted-foreground">Could not load your summary.</p>
      ) : (
        <>
          <div>
            <p className="text-2xl font-extrabold tabular-nums text-success-ink">{data ? formatPeso(data.earnings) : '…'}</p>
            <p className="text-xs text-muted-foreground">Delivery fees earned</p>
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-border pt-3">
            {stat('Delivered', data ? String(data.delivered) : '…')}
            {stat('Distance', data ? `${data.km.toFixed(1)} km` : '…')}
            {stat('Cancelled', data ? String(data.cancelled) : '…')}
          </div>
        </>
      )}
    </section>
  )
}

function HistoryCard({ item }: { item: RiderHistoryItem }) {
  const delivered = item.status === 'DELIVERED'
  return (
    <li>
      <Link to={`/orders/${item.id}`} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-sm font-semibold">
            {item.merchantName}
            <span className="font-normal text-muted-foreground"> → {item.dropoffLabel ?? 'Drop-off'}</span>
          </p>
          <p className={cn('shrink-0 text-base font-extrabold tabular-nums', !delivered && 'text-muted-foreground line-through')}>
            {formatPeso(item.deliveryFee)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>{formatManilaDateTime(item.closedAt, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
          {item.distanceKm != null ? <span>· {item.distanceKm.toFixed(1)} km</span> : null}
          <span>· {item.paymentMethod === 'COD' ? 'COD' : 'Online'}</span>
          <span className={cn(
            'ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold',
            delivered ? 'bg-success-soft text-success-ink' : 'bg-secondary text-muted-foreground',
          )}>
            {STATUS_LABEL[item.status]}
          </span>
        </div>
      </Link>
    </li>
  )
}

/** Paged history below the ongoing deliveries. */
export function RiderHistoryList({ filters, payment, query }: { filters: HistoryFilters; payment: RiderPaymentMethod | null; query: string }) {
  const { items, error, isLoading, hasMore, loadMore, isLoadingMore } = useRiderHistory({
    ...periodParams(filters, payment),
    status: filters.status ?? undefined,
    q: query.trim() || undefined,
    sort: filters.sort,
  })
  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-3">
      <h2 id="history-heading" className="text-base font-extrabold">History</h2>
      {isLoading ? (
        <div className="flex justify-center py-8"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>
      ) : error && items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Could not load your history.</p>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
          <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-semibold">No deliveries in this period</p>
          <p className="text-sm text-muted-foreground">Change the period or filters to see more.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Delivery history">
          {items.map((item) => <HistoryCard key={item.id} item={item} />)}
        </ul>
      )}
      {hasMore ? (
        <Button variant="outline" className="h-11" onClick={loadMore} disabled={isLoadingMore}>
          {isLoadingMore ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : 'Load more'}
        </Button>
      ) : null}
    </section>
  )
}
