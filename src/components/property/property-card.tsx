import { Link } from 'react-router'
import { BedDouble, MapPin } from 'lucide-react'
import type { PropertyDTO } from '@/types'
import { PROPERTY_TYPE_LABELS } from '@/lib/format'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'

/** Guest-facing listing card. Dates are carried to the detail page so availability shows at once. */
export function PropertyCard({ property, dates }: { property: PropertyDTO; dates?: { checkIn?: string; checkOut?: string } }) {
  const query = new URLSearchParams()
  if (dates?.checkIn && dates?.checkOut) {
    query.set('checkIn', dates.checkIn)
    query.set('checkOut', dates.checkOut)
  }
  const search = query.toString()
  const to = `/properties/${property.id}${search ? `?${search}` : ''}`

  return (
    <Link to={to} className="block overflow-hidden rounded-2xl border border-border bg-card transition-opacity">
      <div className="flex min-w-0 items-center gap-3 p-3">
        <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-secondary">
          {property.thumbnailImage ? (
            <img src={property.thumbnailImage} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <BedDouble className="size-8" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--accent-ink)]">
              {PROPERTY_TYPE_LABELS[property.type]}
            </span>
            {property.isVerified ? <VerifiedBadge compact /> : null}
          </div>
          <h3 className="truncate font-extrabold">{property.name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <RatingInline average={property.ratingAverage} count={property.ratingCount} />
            <span className="flex items-center gap-1">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              {[property.barangay, property.city].filter(Boolean).join(', ')}
            </span>
          </div>
          <div className="mt-1 text-xs">
            <span className="font-semibold">
              {property.fromPrice != null ? `From ₱${property.fromPrice} / night` : 'No rooms yet'}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}
