import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2, MapPin, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { buttonVariants } from '@/components/ui/button'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { loginHref } from '@/components/require-auth'
import { RiderApplyForm } from '@/components/rider/rider-apply-form'
import { RiderActiveOrder } from '@/components/rider/rider-active-order'
import { RiderJobCard } from '@/components/rider/rider-job-card'
import { useActiveRiderJobs, useAvailableRiderJobs, useMyPartnerRider } from '@/hooks/use-api'
import { useRiderLocation } from '@/hooks/use-rider-location'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { PartnerRiderStatus, RiderJobDTO, RiderPaymentMethod } from '@/types'

type OrdersPill = 'available' | 'mine'

const STATUS_COPY: Record<PartnerRiderStatus, string> = {
  PENDING_ADMIN: 'Waiting for admin approval. Almost there.',
  APPROVED: 'Approved Partner Rider.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your rider account is suspended.',
}

type FeeSort = 'fee' | 'new'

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

/** Explore → Orders: the rider's side of merchant deliveries (apply, go available, accept, run active orders). */
export function OrdersTab({ query = '' }: { query?: string }) {
  const { isAuthenticated, user } = useAuth()
  const { data: rider, isLoading, error, mutate } = useMyPartnerRider()
  const approved = rider?.status === 'APPROVED'
  const { data: active, error: activeError, mutate: mutateActive } = useActiveRiderJobs(approved)
  const { lat, lng, error: locationError } = useRiderLocation(approved && (Boolean(rider?.isAvailable) || (active?.length ?? 0) > 0))
  const { data: jobs, mutate: mutateJobs } = useAvailableRiderJobs(approved && Boolean(rider?.isAvailable), lat, lng)
  const [toggling, setToggling] = useState(false)
  const [payment, setPayment] = useState<RiderPaymentMethod | null>(null)
  const [sort, setSort] = useState<FeeSort | null>(null)
  const [picked, setPicked] = useState<OrdersPill | null>(null)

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
  const availableJobs = openJobs
    .filter((job) => matchesQuery(job, query) && (payment === null || job.paymentMethod === payment))
    .sort(sort === 'fee' ? (a, b) => b.deliveryFee - a.deliveryFee
      : sort === 'new' ? (a, b) => b.searchStartedAt.localeCompare(a.searchStartedAt)
        : () => 0)
  const filtering = Boolean(query) || payment !== null
  const pill = picked ?? (activeJobs.length > 0 ? 'mine' : 'available')

  return (
    <section className="flex flex-col gap-4 px-4 py-4 pb-10">
      {pill === 'available' && rider.isAvailable ? (
        <div role="group" aria-label="Filter orders" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          <FilterChip active={payment === 'COD'} onClick={() => setPayment(payment === 'COD' ? null : 'COD')}>COD</FilterChip>
          <FilterChip active={payment === 'ONLINE_PAYMENT'} onClick={() => setPayment(payment === 'ONLINE_PAYMENT' ? null : 'ONLINE_PAYMENT')}>Online</FilterChip>
          <FilterChip active={sort === 'fee'} onClick={() => setSort(sort === 'fee' ? null : 'fee')}>Highest fee</FilterChip>
          <FilterChip active={sort === 'new'} onClick={() => setSort(sort === 'new' ? null : 'new')}>Newest</FilterChip>
        </div>
      ) : null}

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

      {pill === 'mine' ? (
        activeJobs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            {query ? 'No ongoing delivery matches your search.' : 'No ongoing delivery. Take one from Available.'}
          </p>
        ) : (
          <div className="flex flex-col gap-3" aria-label="Your active orders">
            {activeJobs.map((job) => (
              <RiderActiveOrder key={`${job.kind}-${job.id}`} job={job} onChanged={async () => { await mutateActive(); await mutateJobs() }} />
            ))}
          </div>
        )
      ) : (
        <>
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

          {rider.isAvailable && locationError ? (
            <p role="status" className="rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
              {locationError}
            </p>
          ) : null}

          {rider.isAvailable ? (
            <div className="flex flex-col gap-3" aria-label="Available orders">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <MapPin className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
                Available orders
                <span className="text-xs font-semibold text-muted-foreground tabular-nums">{availableJobs.length}</span>
              </h2>
              {availableJobs.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                  {filtering && openJobs.length > 0 ? 'No orders match your search or filter.' : 'No open orders right now. New ones appear here automatically.'}
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {availableJobs.map((job) => (
                    <RiderJobCard key={`${job.kind}-${job.id}`} job={job} onAccept={accept} />
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'border-foreground bg-foreground text-background shadow-card' : 'border-border bg-card text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}
