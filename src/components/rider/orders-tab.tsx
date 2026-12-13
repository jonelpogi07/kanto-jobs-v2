import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Loader2, SearchX, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { buttonVariants } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { loginHref } from '@/components/require-auth'
import { RiderApplyForm } from '@/components/rider/rider-apply-form'
import { RiderActiveOrder } from '@/components/rider/rider-active-order'
import { RiderJobCard } from '@/components/rider/rider-job-card'
import { RiderHistoryList, RiderSummaryCard, type HistoryFilters } from '@/components/rider/rider-history'
import { useActiveRiderJobs, useAvailableRiderJobs, useMyPartnerRider } from '@/hooks/use-api'
import { useRiderLocation } from '@/hooks/use-rider-location'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import { sortOpenOrders, type OrderSort } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import type { PartnerRiderStatus, RiderJobDTO, RiderPaymentMethod } from '@/types'

type OrdersPill = 'available' | 'mine'

const STATUS_COPY: Record<PartnerRiderStatus, string> = {
  PENDING_ADMIN: 'Waiting for admin approval. Almost there.',
  APPROVED: 'Approved Partner Rider.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your rider account is suspended.',
}

const SORT_OPTIONS: readonly { value: OrderSort; label: string }[] = [
  { value: 'server', label: 'Default' },
  { value: 'new', label: 'Newest' },
  { value: 'fee', label: 'Highest fee' },
  { value: 'payment', label: 'Payment first' },
]

/** Same folding the Explore search uses: no accents, lowercase, words only. */
function fold(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function matchesQuery(job: RiderJobDTO, query: string) {
  if (!query) return true
  const haystack = fold(`${job.pickupLabel ?? ''} ${job.dropoffLabel ?? ''}`)
  return query.split(' ').every((word) => haystack.includes(word))
}

const PILLS: readonly { id: OrdersPill; label: string }[] = [
  { id: 'available', label: 'Available' },
  { id: 'mine', label: 'My deliveries' },
]

/**
 * The payment filter, drawn in the Explore header where every other tab keeps its chips,
 * so the Orders tab needs no top spacing of its own.
 */
export function OrdersPaymentChips({ value, onChange }: {
  value: RiderPaymentMethod | null
  onChange: (value: RiderPaymentMethod | null) => void
}) {
  return (
    <div role="group" aria-label="Payment filter" className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1">
      <FilterChip active={value === null} onClick={() => onChange(null)}>All</FilterChip>
      <FilterChip active={value === 'COD'} onClick={() => onChange(value === 'COD' ? null : 'COD')}>COD</FilterChip>
      <FilterChip active={value === 'ONLINE_PAYMENT'} onClick={() => onChange(value === 'ONLINE_PAYMENT' ? null : 'ONLINE_PAYMENT')}>Online</FilterChip>
    </div>
  )
}

/** Explore → Orders: the rider's side of merchant deliveries (apply, go available, accept, run active orders). */
export function OrdersTab({ query = '', payment, history }: { query?: string; payment: RiderPaymentMethod | null; history: HistoryFilters }) {
  const { isAuthenticated, user } = useAuth()
  const { data: rider, isLoading, error, mutate } = useMyPartnerRider()
  const approved = rider?.status === 'APPROVED'
  const { data: active, error: activeError, mutate: mutateActive } = useActiveRiderJobs(approved)
  const { lat, lng, error: locationError } = useRiderLocation(approved && (Boolean(rider?.isAvailable) || (active?.length ?? 0) > 0))
  const { data: jobs, mutate: mutateJobs } = useAvailableRiderJobs(approved && Boolean(rider?.isAvailable), lat, lng)
  const [toggling, setToggling] = useState(false)
  // Default: keep the order the server sends.
  const [sort, setSort] = useState<OrderSort>('server')
  // The pill lives in the URL (like the other tabs) so Back from an order lands on the same pill.
  const [searchParams, setSearchParams] = useSearchParams()
  const pillParam = searchParams.get('pill')
  const picked: OrdersPill | null = pillParam === 'mine' || pillParam === 'available' ? pillParam : null
  function setPicked(next: OrdersPill) {
    setSearchParams((params) => {
      params.set('pill', next)
      return params
    }, { replace: true })
  }

  async function setAvailable(available: boolean) {
    setToggling(true)
    try {
      await api.partnerRiders.setAvailable(available)
      await mutate()
      await mutateJobs()
    } catch (cause) {
      toast.error('Could not update your availability', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setToggling(false)
    }
  }

  async function accept(job: RiderJobDTO) {
    try {
      await api.merchantOrders.accept(job.id)
      toast.success('You took the order')
      await mutateJobs()
      await mutateActive()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Please try again.'
      toast.error(message.includes('Another rider took this') ? 'Another rider took this' : 'Could not accept the order', { description: message })
      await mutateJobs()
    }
  }

  if (!isAuthenticated) {
    return (
      <section className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p className="text-sm font-semibold">Log in to deliver orders.</p>
        <Link to={loginHref('/explore?tab=orders')} className={cn(buttonVariants(), 'h-11 w-full max-w-xs font-bold')}>
          Log in or sign up
        </Link>
      </section>
    )
  }

  if (user?.role === 'ADMIN') {
    return <p className="px-4 py-10 text-center text-sm text-muted-foreground">Admin accounts can't deliver orders.</p>
  }

  if (isLoading && !error) {
    return <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>
  }

  if (!rider) {
    return (
      <section className="flex flex-col gap-4 px-4 py-4">
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-5 text-center">
          <Truck className="size-9 text-[var(--accent-ink)]" aria-hidden="true" />
          <p className="font-bold">Earn by delivering store orders</p>
          <p className="text-sm text-muted-foreground">Apply with your ID, vehicle and GCash. Admin approves you, then open orders appear here.</p>
        </div>
        <RiderApplyForm onSaved={async () => { await mutate() }} />
      </section>
    )
  }

  if (rider.status !== 'APPROVED') {
    return (
      <section className="flex flex-col gap-4 px-4 py-4">
        <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-bold">{STATUS_COPY[rider.status]}</p>
          {rider.adminNote ? <p className="text-sm text-muted-foreground">{rider.adminNote}</p> : null}
        </div>
        {rider.status === 'REJECTED' ? (
          <RiderApplyForm rider={rider} onSaved={async () => { await mutate() }} />
        ) : null}
      </section>
    )
  }

  // Wait for active deliveries so the default pill doesn't flip after first paint.
  if (active === undefined && !activeError) {
    return <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>
  }

  const activeJobs = (active ?? []).filter((job) => matchesQuery(job, query))
  const openJobs = jobs ?? []
  const availableJobs = sortOpenOrders(
    openJobs.filter((job) => matchesQuery(job, query) && (payment === null || job.paymentMethod === payment)),
    sort,
  )
  const filtering = Boolean(query) || payment !== null
  const pill = picked ?? (activeJobs.length > 0 ? 'mine' : 'available')
  const orderCount = pill === 'mine' ? activeJobs.length : availableJobs.length

  return (
    <section aria-labelledby="orders-heading" className="flex flex-col gap-3 px-4 pt-4 pb-10">
      <div role="tablist" aria-label="Show" className="grid grid-cols-2 gap-0.5 rounded-full border border-border bg-secondary p-0.5">
        {PILLS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pill === p.id}
            onClick={() => setPicked(p.id)}
            className={cn(
              'h-9 min-w-0 truncate rounded-full px-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              pill === p.id ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {p.label}
            {p.id === 'mine' && activeJobs.length > 0 ? <span className="ml-1 tabular-nums">({activeJobs.length})</span> : null}
          </button>
        ))}
      </div>

      {pill === 'available' ? (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <Truck className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Available for orders</p>
            <p className="text-xs text-muted-foreground">
              {rider.isAvailable ? 'Open orders show up below.' : 'Turn this on to see orders.'}
            </p>
          </div>
          <ToggleSwitch checked={rider.isAvailable} onChange={(next) => void setAvailable(next)} aria-label="Available for orders" disabled={toggling} />
        </div>
      ) : null}

      {pill === 'available' && rider.isAvailable && locationError ? (
        <p role="status" className="rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
          {locationError}
        </p>
      ) : null}

      {pill === 'mine' ? <RiderSummaryCard filters={history} payment={payment} /> : null}

      <div className="flex min-w-0 items-center justify-between gap-3">
        <h2 id="orders-heading" className="min-w-0 flex-1 truncate text-base font-extrabold">
          {pill === 'mine'
            ? (orderCount === 1 ? '1 ongoing delivery' : `${orderCount} ongoing deliveries`)
            : (orderCount === 1 ? '1 order' : `${orderCount} orders`)}
        </h2>
        {pill === 'available' ? (
          <Select
            items={SORT_OPTIONS}
            value={sort}
            onValueChange={(value) => setSort((value as OrderSort) ?? 'server')}
          >
            <SelectTrigger aria-label="Sort orders" className="h-10 max-w-[58vw] shrink-0 rounded-2xl px-3 text-xs font-medium">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
      </div>

      {pill === 'mine' ? (
        activeJobs.length === 0 ? (
          <EmptyState
            title={query ? 'No ongoing delivery matches your search' : 'No ongoing delivery'}
            hint="Take one from Available."
          />
        ) : (
          <div className="flex flex-col gap-3 pb-4" aria-label="Your active orders">
            {activeJobs.map((job) => (
              <RiderActiveOrder key={`${job.kind}-${job.id}`} job={job} onChanged={async () => { await mutateActive(); await mutateJobs() }} />
            ))}
          </div>
        )
      ) : rider.isAvailable ? (
        availableJobs.length === 0 ? (
          <EmptyState
            title={filtering && openJobs.length > 0 ? 'No orders match your filters' : 'No open orders right now'}
            hint={filtering && openJobs.length > 0
              ? 'Clear the payment filter or change your search.'
              : 'New ones appear here automatically.'}
          />
        ) : (
          <ul className="flex flex-col gap-3 pb-4" aria-label="Available orders">
            {availableJobs.map((job) => (
              <RiderJobCard key={`${job.kind}-${job.id}`} job={job} onAccept={accept} />
            ))}
          </ul>
        )
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Turn on Available for orders to see open orders.
        </p>
      )}

      {pill === 'mine' ? <RiderHistoryList filters={history} payment={payment} query={query} /> : null}
    </section>
  )
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        active ? 'border-foreground bg-foreground text-background shadow-card' : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}
