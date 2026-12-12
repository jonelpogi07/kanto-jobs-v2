import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Bike, CarFront, Loader2, ShoppingBag, type LucideIcon } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { PostTricycleGigSheet } from '@/components/tricycle/post-tricycle-gig-sheet'
import { TricycleGigCard } from '@/components/tricycle/tricycle-gig-card'
import { useMyTricycleDriver, useMyTricycleGigs, useRefreshAll, useTricycleFeed } from '@/hooks/use-api'
import { loginHref } from '@/components/require-auth'
import { useAuth } from '@/lib/auth'
import { TRICYCLE_RIDES_ONLY_COPY } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { JobPostDTO, TricycleDriverDTO } from '@/types'
import {
  applyMyGigFilters,
  applyTricycleFilters,
  isActiveTricycleGig,
  TricycleViewToggle,
  type TricycleFilters,
  type TricycleModeFilter,
} from '@/components/tricycle/tricycle-filters'

const FEED_PARAMS = { size: 50 }

const DRIVER_STATUS_COPY: Record<TricycleDriverDTO['status'], string> = {
  PENDING_TODA: 'Waiting for your TODA President to review your application.',
  PENDING_ADMIN: 'Waiting for Admin approval. Almost there.',
  APPROVED: 'Approved Partner Tricycle driver.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your driver account is suspended.',
}

export function TricycleTab({
  view,
  onViewChange,
  mode,
  filters,
  onOpenPabili,
}: {
  view: 'book' | 'drive'
  onViewChange: (view: 'book' | 'drive') => void
  mode: TricycleModeFilter
  filters: TricycleFilters
  /** Opens the Delivery/Pabili sheet (Task 12 owns the sheet). */
  onOpenPabili: () => void
}) {
  const { user } = useAuth()
  const [booking, setBooking] = useState(false)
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
      <TricycleViewToggle view={view} onViewChange={onViewChange} />
      {view === 'book' ? (
        <BookPanel
          mode={mode}
          filters={filters}
          onBook={() => setBooking(true)}
          onOpenPabili={onOpenPabili}
          onRefresh={refreshAll}
        />
      ) : (
        <DrivePanel mode={mode} filters={filters} onRefresh={refreshAll} />
      )}

      {booking ? <PostTricycleGigSheet onClose={() => setBooking(false)} /> : null}
    </section>
  )
}

function EmptyNote({ icon: Icon, title, hint }: { icon: LucideIcon; title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
      <Icon className="mb-1 size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}

function GigGroup({ title, jobs }: { title: string; jobs: JobPostDTO[] }) {
  if (jobs.length === 0) return null
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h2 className="flex items-baseline gap-2 text-sm font-bold">
        {title}
        <span className="text-xs font-semibold text-muted-foreground tabular-nums">{jobs.length}</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {jobs.map((job) => (
          <li key={job.id}>
            <TricycleGigCard job={job} viewer="client" />
          </li>
        ))}
      </ul>
    </section>
  )
}

function BookPanel({
  mode,
  filters,
  onBook,
  onOpenPabili,
  onRefresh,
}: {
  mode: TricycleModeFilter
  filters: TricycleFilters
  onBook: () => void
  onOpenPabili: () => void
  onRefresh: () => Promise<unknown>
}) {
  const { jobs: myTricycleGigs, hasMore, loadMore, isLoading, isLoadingMore } = useMyTricycleGigs()
  const shown = applyMyGigFilters(myTricycleGigs, mode, filters)
  const active = shown.filter(isActiveTricycleGig)
  const earlier = shown.filter((job) => !isActiveTricycleGig(job))

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex flex-col gap-5 pb-4">
      <button
        type="button"
        onClick={onBook}
        className="group relative flex min-h-32 flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-card transition-colors outline-none hover:border-[var(--accent-border)] focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          <CarFront className="size-5" aria-hidden="true" />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-base font-extrabold">Pasakay</span>
          <span className="text-xs text-muted-foreground">Ride to your drop-off</span>
        </span>
        <ArrowUpRight
          className="absolute top-3.5 right-3.5 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </button>

      <div className="flex flex-col gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
        <p className="flex items-start gap-2 text-sm font-semibold text-[var(--accent-ink)]">
          <ShoppingBag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {TRICYCLE_RIDES_ONLY_COPY}
        </p>
        <Button variant="outline" className="h-10 w-full font-bold" onClick={onOpenPabili}>
          Delivery/Pabili
        </Button>
      </div>

      {isLoading ? (
        <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading your gigs…
        </p>
      ) : shown.length === 0 ? (
        <EmptyNote
          icon={Bike}
          title={myTricycleGigs.length === 0 ? 'No tricycle gigs yet' : 'No gigs match your filters'}
          hint={myTricycleGigs.length === 0 ? 'Book a Pasakay above.' : 'Try another category or status.'}
        />
      ) : (
        <>
          <GigGroup title="Active" jobs={active} />
          <GigGroup title="Earlier" jobs={earlier} />
        </>
      )}
      {hasMore ? (
        <Button variant="outline" className="w-full" disabled={isLoadingMore} onClick={loadMore}>
          {isLoadingMore ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Load more
        </Button>
      ) : null}
    </PullToRefresh>
  )
}

function DrivePanel({
  mode,
  filters,
  onRefresh,
}: {
  mode: TricycleModeFilter
  filters: TricycleFilters
  onRefresh: () => Promise<unknown>
}) {
  const { data: driver, isLoading, error } = useMyTricycleDriver()
  const approved = driver?.status === 'APPROVED'
  const suspended = approved && driver?.todaStatus === 'SUSPENDED'
  // Backend caps a page at 50; the feed only holds gigs offered to this TODA, so one page is all of it.
  const { data: feed, isValidating, error: feedError } = useTricycleFeed(approved && !suspended ? FEED_PARAMS : null)
  const all = feed?.content ?? []
  const jobs = applyTricycleFilters(all, mode, filters)

  if (isLoading && !error) {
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

  if (suspended) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-bold">{driver.todaName} · #{driver.bodyNumber}</p>
        <p className="text-sm text-muted-foreground">Your TODA is suspended — contact your president</p>
      </div>
    )
  }

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          <Bike className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold">{driver.todaName}</h2>
          <p className="text-xs text-muted-foreground">
            Body #{driver.bodyNumber} · {all.length} gig{all.length === 1 ? '' : 's'} offered
          </p>
        </div>
        {isValidating ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" /> : null}
      </div>

      {jobs.length ? (
        <ul className="flex flex-col gap-3 pb-4">
          {jobs.map((job) => (
            <li key={job.id}>
              <TricycleGigCard job={job} viewer="driver" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote
          icon={Bike}
          title={feedError && !feed ? "Couldn't load gigs" : all.length ? 'No gigs match your filters' : 'No gigs for your TODA right now'}
          hint={
            feedError && !feed
              ? "Check your connection — we'll keep trying."
              : all.length
              ? 'Try another category or loosen a filter.'
              : 'New ones appear here automatically.'
          }
        />
      )}
    </PullToRefresh>
  )
}
