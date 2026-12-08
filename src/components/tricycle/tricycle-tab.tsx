import { useState } from 'react'
import { Link } from 'react-router'
import { Bike, CarFront, Loader2, ShoppingBag } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { PostTricycleGigSheet } from '@/components/tricycle/post-tricycle-gig-sheet'
import { TricycleGigCard } from '@/components/tricycle/tricycle-gig-card'
import { useMyJobs, useMyTricycleDriver, useRefreshAll, useTricycleFeed } from '@/hooks/use-api'
import { loginHref } from '@/components/require-auth'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'
import type { TricycleDriverDTO, TricycleMode } from '@/types'

const MODE_PILLS: { value: 'ALL' | TricycleMode; label: string; hint?: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PASAKAY', label: 'Pasakay' },
  { value: 'PABILI', label: 'Pabili', hint: 'Non-merchant delivery' },
  { value: 'PADELIVER', label: 'Padeliver', hint: 'Merchant order delivery' },
]

const DRIVER_STATUS_COPY: Record<TricycleDriverDTO['status'], string> = {
  PENDING_TODA: 'Waiting for your TODA President to review your application.',
  PENDING_ADMIN: 'Waiting for Admin approval. Almost there.',
  APPROVED: 'Approved Partner Tricycle driver.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your driver account is suspended.',
}

export function TricycleTab() {
  const { user } = useAuth()
  const [view, setView] = useState<'book' | 'drive'>('book')
  const [bookingMode, setBookingMode] = useState<'PASAKAY' | 'PABILI' | null>(null)
  const refreshAll = useRefreshAll()

  if (!user) {
    return (
      <section className="flex flex-col items-center gap-3 px-4 py-12 text-center">
        <Bike className="size-10 text-[var(--accent-ink)]" aria-hidden="true" />
        <p className="font-semibold">Log in to book a tricycle or drive with a TODA.</p>
        <Link to={loginHref('/explore?tab=tricycle')} className={cn(buttonVariants(), 'mt-1')}>
          Log in to continue
        </Link>
      </section>
    )
  }

  return (
    <section aria-label="Tricycle" className="flex flex-col gap-4 px-4 pt-4">
      <div role="tablist" aria-label="Book or drive" className="grid grid-cols-2 gap-1 rounded-full border border-border bg-secondary p-1">
        {(['book', 'drive'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn(
              'h-9 rounded-full text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              view === v ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {v === 'book' ? 'Book' : 'Drive'}
          </button>
        ))}
      </div>

      {view === 'book' ? (
        <BookPanel onBook={(next) => setBookingMode(next)} onRefresh={refreshAll} />
      ) : (
        <DrivePanel onRefresh={refreshAll} />
      )}

      {bookingMode ? (
        <PostTricycleGigSheet mode={bookingMode} onClose={() => setBookingMode(null)} />
      ) : null}
    </section>
  )
}

/** Mode filter shown above the driver's feed. */
function TricycleCategoryPills({
  value,
  onChange,
}: {
  value: 'ALL' | TricycleMode
  onChange: (mode: 'ALL' | TricycleMode) => void
}) {
  return (
    <div className="-mx-4 flex items-center gap-2 px-4">
      <div
        className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1"
        role="group"
        aria-label="Tricycle categories"
      >
        {MODE_PILLS.map((pill) => {
          const active = value === pill.value
          return (
            <button
              key={pill.value}
              type="button"
              data-active={active}
              aria-pressed={active}
              title={pill.hint}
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
    </div>
  )
}

function BookPanel({
  onBook,
  onRefresh,
}: {
  onBook: (mode: 'PASAKAY' | 'PABILI') => void
  onRefresh: () => Promise<unknown>
}) {
  const { data: myJobs, isLoading } = useMyJobs()
  const myTricycleGigs = (myJobs?.content ?? []).filter(
    (job) => job.tricycleMode != null,
  )

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onBook('PASAKAY')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-gradient-to-br from-primary/15 to-card p-4 text-left shadow-card transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <CarFront className="size-7 text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="text-base font-extrabold">Pasakay</span>
          <span className="text-xs text-muted-foreground">Ride to your drop-off</span>
        </button>
        <button
          type="button"
          onClick={() => onBook('PABILI')}
          className="flex flex-col items-start gap-2 rounded-2xl border border-border bg-gradient-to-br from-success/15 to-card p-4 text-left shadow-card transition-colors hover:border-success/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ShoppingBag className="size-7 text-success-ink" aria-hidden="true" />
          <span className="text-base font-extrabold">Pabili</span>
          <span className="text-xs text-muted-foreground">Buy &amp; bring anything</span>
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-bold">My tricycle gigs</h2>
        {isLoading ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading your gigs…
          </p>
        ) : myTricycleGigs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No tricycle gigs yet. Book a Pasakay or post a Pabili above.
          </p>
        ) : (
          <ul className="flex flex-col gap-3 pb-4">
            {myTricycleGigs.map((job) => (
              <li key={job.id}>
                <TricycleGigCard job={job} viewer="client" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </PullToRefresh>
  )
}

function DrivePanel({ onRefresh }: { onRefresh: () => Promise<unknown> }) {
  const [mode, setMode] = useState<'ALL' | TricycleMode>('ALL')
  const { data: driver, isLoading, error } = useMyTricycleDriver()
  const approved = driver?.status === 'APPROVED'
  const { data: feed, isValidating } = useTricycleFeed(
    approved ? { mode: mode === 'ALL' ? undefined : mode } : null,
  )

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Checking your driver profile…
      </p>
    )
  }

  if (!driver) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
        <Bike className="size-9 text-[var(--accent-ink)]" aria-hidden="true" />
        <p className="font-semibold">Drive with a TODA and earn from every trip.</p>
        <p className="text-sm text-muted-foreground">
          {error ? 'Register as a Partner Tricycle driver to see gigs offered to your TODA.' : 'Become a Partner Tricycle.'}
        </p>
        <Link to="/tricycle-driver" className={cn(buttonVariants(), 'w-full')}>
          Become a Partner Tricycle
        </Link>
      </div>
    )
  }

  if (!approved) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-bold">{driver.todaName} · #{driver.bodyNumber}</p>
        <p className="text-sm text-muted-foreground">{DRIVER_STATUS_COPY[driver.status]}</p>
        {driver.status === 'REJECTED' && driver.rejectionReason ? (
          <p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{driver.rejectionReason}</p>
        ) : null}
        <Link to="/tricycle-driver" className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
          Manage driver profile
        </Link>
      </div>
    )
  }

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-sm font-bold">
          {driver.todaName} · #{driver.bodyNumber}
        </h2>
        {isValidating ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
      </div>
      <TricycleCategoryPills value={mode} onChange={setMode} />

      {feed?.content.length ? (
        <ul className="flex flex-col gap-3 pb-4">
          {feed.content.map((job) => (
            <li key={job.id}>
              <TricycleGigCard job={job} viewer="driver" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No gigs offered to your TODA right now. New ones appear here automatically.
        </p>
      )}
    </PullToRefresh>
  )
}
