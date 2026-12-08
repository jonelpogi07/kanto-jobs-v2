import { Link } from 'react-router'
import { MapPin } from 'lucide-react'
import { DispatchCountdown } from '@/components/tricycle/dispatch-countdown'
import { TRICYCLE_MODE_LABELS, formatPeso, timeAgo } from '@/lib/format'
import type { JobPostDTO } from '@/types'

export const DISPATCH_EXHAUSTED_COPY = 'No tricycle driver available — cancelled. Nothing was charged.'

/** One tricycle gig, as the client or as a driver sees it. */
export function TricycleGigCard({ job, viewer }: { job: JobPostDTO; viewer: 'client' | 'driver' }) {
  const mode = job.tricycleMode ? TRICYCLE_MODE_LABELS[job.tricycleMode] : 'Tricycle'
  const showLive = job.status === 'OPEN'

  return (
    <Link
      to={`/jobs/${job.id}`}
      className="group flex flex-col gap-2 rounded-2xl border border-border/80 bg-card p-4 shadow-card transition-colors outline-none hover:border-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">{mode}</p>
          <h3 className="mt-0.5 line-clamp-2 text-pretty text-base leading-snug font-bold break-words [overflow-wrap:anywhere]">
            {job.title}
          </h3>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg leading-tight font-extrabold text-success-ink">{formatPeso(job.amount)}</p>
          {viewer === 'driver' && job.distanceKm != null ? (
            <p className="text-[11px] font-medium text-muted-foreground">{job.distanceKm.toFixed(1)} km away</p>
          ) : (
            <p className="text-[11px] text-muted-foreground">{timeAgo(job.createdAt)}</p>
          )}
        </div>
      </div>

      {job.pickup || job.dropoff ? (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          {job.pickup ? (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
              <span className="truncate">{job.pickup.label || 'Pickup pin'}</span>
            </span>
          ) : null}
          {job.dropoff ? (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-success-ink" aria-hidden="true" />
              <span className="truncate">{job.dropoff.label || 'Drop-off pin'}</span>
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-border pt-2 text-xs font-medium">
        {job.dispatchStage === 'EXHAUSTED' ? (
          <span className="text-destructive">{DISPATCH_EXHAUSTED_COPY}</span>
        ) : job.dispatchStage === 'LOCKED' ? (
          <span className="text-foreground">
            {job.applicantCount} applicant{job.applicantCount === 1 ? '' : 's'}
            {job.dispatchTodaName ? ` · ${job.dispatchTodaName}` : ''}
          </span>
        ) : job.dispatchStage === 'BROADCAST' && showLive ? (
          <span className="text-[var(--accent-ink)]">
            Asking all nearby TODAs
            <DispatchCountdown prefix=" · " expiresAt={job.dispatchExpiresAt} />
          </span>
        ) : showLive && job.dispatchTodaName ? (
          <span className="text-[var(--accent-ink)]">
            Finding a driver · {job.dispatchTodaName}<DispatchCountdown prefix=" · " expiresAt={job.dispatchExpiresAt} />
          </span>
        ) : (
          <span className="text-muted-foreground">{job.status === 'COMPLETED' ? 'Completed' : job.status}</span>
        )}
      </div>
    </Link>
  )
}
