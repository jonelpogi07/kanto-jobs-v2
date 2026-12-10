import { Link } from 'react-router'
import { MapPin, Wrench } from 'lucide-react'
import type { ServiceProviderDTO } from '@/types'
import { DistanceLine } from '@/components/location/distance-line'
import { SERVICE_CATEGORY_LABELS } from '@/lib/format'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'
import { cn } from '@/lib/utils'

export function ServiceCard({ provider }: { provider: ServiceProviderDTO }) {
  const contents = (
    <div className="flex min-w-0 items-center gap-3 p-3">
      <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
        {provider.thumbnailImage ? (
          <img src={provider.thumbnailImage} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <Wrench className="size-8" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-1.5">
          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-ink)]">
            {SERVICE_CATEGORY_LABELS[provider.category]}
          </span>
          {provider.isVerified ? <VerifiedBadge compact /> : null}
        </div>
        <h3 className="truncate font-extrabold">{provider.name}</h3>
        <p className="truncate text-xs text-muted-foreground">{provider.bio || 'Local home service professional'}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
          <RatingInline average={provider.ratingAverage} count={provider.ratingCount} />
          {provider.responseTimeEstimate ? <span>{provider.responseTimeEstimate}</span> : null}
          <span className="flex items-center gap-1">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            {provider.barangay}
          </span>
          <DistanceLine km={provider.distanceKm} />
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          <span className={cn('font-bold', provider.isAvailable ? 'text-success-ink' : 'text-muted-foreground')}>
            {provider.isAvailable ? 'AVAILABLE' : 'UNAVAILABLE'}
          </span>
          <span className="font-semibold">From ₱{provider.startingRate}</span>
        </div>
      </div>
    </div>
  )

  const className = cn(
    'block overflow-hidden rounded-2xl border border-border bg-card transition-opacity',
    !provider.isAvailable && 'cursor-not-allowed opacity-55',
  )

  return provider.isAvailable ? (
    <Link to={`/services/${provider.id}`} className={className}>{contents}</Link>
  ) : (
    <article aria-disabled="true" className={className}>{contents}</article>
  )
}
