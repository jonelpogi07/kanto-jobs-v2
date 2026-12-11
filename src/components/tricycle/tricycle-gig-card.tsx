import { Link } from 'react-router'
import { CarFront, CircleAlert, Package, Radio, ShoppingBag, Users, type LucideIcon } from 'lucide-react'
import { DispatchCountdown } from '@/components/tricycle/dispatch-countdown'
import { TRICYCLE_MODE_LABELS, formatPeso, timeAgo } from '@/lib/format'
import { cleanTricycleTitle, pinHeadline, pinPlace, pinSubLabel, tripDistanceLabel } from '@/lib/tricycle-place'
import { cn } from '@/lib/utils'
import type { JobPostDTO, TricycleMode } from '@/types'

export const DISPATCH_EXHAUSTED_COPY = 'No tricycle driver available — cancelled. Nothing was charged.'

const MODE_ICONS: Record<TricycleMode, LucideIcon> = {
  PASAKAY: CarFront,
  PABILI: ShoppingBag,
  PADELIVER: Package,
}

/** The state line at the foot of the card: a tinted strip, so a dead or live gig reads before its text does. */
function StatusStrip({ job }: { job: JobPostDTO }) {
  const live = job.status === 'OPEN'
  const base = 'flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium'

  if (job.dispatchStage === 'EXHAUSTED') {
    return (
      <p className={cn(base, 'bg-destructive/10 text-destructive')}>
        <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
        {DISPATCH_EXHAUSTED_COPY}
      </p>
    )
  }
  if (job.dispatchStage === 'LOCKED') {
    return (
      <p className={cn(base, 'bg-secondary text-foreground')}>
        <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 truncate">
          {job.applicantCount} applicant{job.applicantCount === 1 ? '' : 's'}
          {job.dispatchTodaName ? ` · ${job.dispatchTodaName}` : ''}
        </span>
      </p>
    )
  }
  if (live && (job.dispatchStage === 'BROADCAST' || job.dispatchTodaName)) {
    return (
      <p className={cn(base, 'bg-[var(--accent-soft)] text-[var(--accent-ink)]')}>
        <Radio className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">
          {job.dispatchStage === 'BROADCAST' ? 'Asking all nearby TODAs' : `Finding a driver · ${job.dispatchTodaName}`}
          <DispatchCountdown prefix=" · " expiresAt={job.dispatchExpiresAt} />
        </span>
      </p>
    )
  }
  return <p className="px-1 text-xs font-medium text-muted-foreground">{job.status === 'COMPLETED' ? 'Completed' : job.status}</p>
}

/** One tricycle gig, as the client or as a driver sees it. */
export function TricycleGigCard({ job, viewer }: { job: JobPostDTO; viewer: 'client' | 'driver' }) {
  const modeLabel = job.tricycleMode ? TRICYCLE_MODE_LABELS[job.tricycleMode] : 'Tricycle'
  const ModeIcon = job.tricycleMode ? MODE_ICONS[job.tricycleMode] : CarFront

  return (
    <Link
      to={`/jobs/${job.id}`}
      className="group flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-card transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary py-1 pr-2.5 pl-2 text-[11px] font-bold">
          <ModeIcon className="size-3.5 text-[var(--accent-ink)]" aria-hidden="true" />
          {modeLabel}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground">
          {viewer === 'driver' && job.distanceKm != null ? `${job.distanceKm.toFixed(1)} km away` : timeAgo(job.createdAt)}
        </span>
      </div>

      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 min-w-0 text-pretty text-base leading-snug font-bold break-words [overflow-wrap:anywhere]">
          {cleanTricycleTitle(job.title)}
        </h3>
        <p className="shrink-0 text-xl leading-tight font-extrabold tabular-nums text-success-ink">{formatPeso(job.amount)}</p>
      </div>

      {job.pickup || job.dropoff ? (
        // A short route: the rail joins the pickup ring to the drop-off dot.
        <ol className="relative flex flex-col gap-2 text-xs text-muted-foreground">
          {job.pickup && job.dropoff ? (
            <span className="absolute top-3 bottom-3 left-[5px] w-px bg-border" aria-hidden="true" />
          ) : null}
          {job.pickup ? (
            <li className="relative flex items-center gap-3">
              <span className="z-10 size-[11px] shrink-0 rounded-full border-2 border-[var(--accent-ink)] bg-card" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate">{pinHeadline(job.pickup, 'pickup')}</span>
                {pinPlace(job.pickup) ? <span className="block truncate text-[11px]">{pinSubLabel(job.pickup, 'pickup')}</span> : null}
              </span>
            </li>
          ) : null}
          {job.dropoff ? (
            <li className="relative flex items-center gap-3">
              <span className="z-10 size-[11px] shrink-0 rounded-full bg-success-ink" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block truncate">{pinHeadline(job.dropoff, 'dropoff')}</span>
                {pinPlace(job.dropoff) ? <span className="block truncate text-[11px]">{pinSubLabel(job.dropoff, 'dropoff')}</span> : null}
              </span>
            </li>
          ) : null}
          {job.pickup && job.dropoff ? (
            <li className="flex items-center gap-3 pl-0.5 font-semibold text-foreground/80">
              <span aria-hidden="true">↔</span>
              {tripDistanceLabel(job.pickup, job.dropoff)}
            </li>
          ) : null}
        </ol>
      ) : null}

      {viewer === 'driver' && job.merchantPrepTimeMin != null && job.merchantPrepTimeMax != null ? (
        <p className="px-1 text-xs text-muted-foreground">Prep {job.merchantPrepTimeMin}–{job.merchantPrepTimeMax} min</p>
      ) : null}
      <StatusStrip job={job} />
    </Link>
  )
}
