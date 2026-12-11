import { useState } from 'react'
import { Link } from 'react-router'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'
import { BedDouble, MapPin } from 'lucide-react'
import type { PropertyDTO } from '@/types'
import { PROPERTY_TYPE_LABELS, formatPeso } from '@/lib/format'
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
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const cover = property.thumbnailImage
  // The cover is normally photos[0]; fall back to it alone if it isn't in the list.
  const photos = cover && !property.photos.includes(cover) ? [cover] : property.photos

  // Not one big <Link>: the photo is its own button (a button can't sit inside a link).
  return (
    <div className="group overflow-hidden rounded-2xl border border-border/80 bg-card shadow-card transition-colors hover:border-primary/40">
      <div className="relative aspect-[16/10] bg-secondary">
        {cover ? (
          <button type="button" aria-label={`View ${property.name} photos`} className="size-full cursor-zoom-in outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
            onClick={() => setLightboxIndex(Math.max(0, photos.indexOf(cover)))}>
            <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <BedDouble className="size-10" aria-hidden="true" />
          </div>
        )}
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-card/95 px-2.5 py-1 text-[11px] font-bold text-foreground shadow-card">
          {PROPERTY_TYPE_LABELS[property.type]}
        </span>
      </div>
      <Link to={to} className="flex flex-col gap-1.5 p-4 outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50">
        <div className="flex items-start justify-between gap-3">
          <h3 className="flex min-w-0 items-center gap-1.5 text-base leading-snug font-extrabold">
            <span className="truncate">{property.name}</span>
            {property.isVerified ? <VerifiedBadge compact /> : null}
          </h3>
          <div className="shrink-0 text-[11px]">
            <RatingInline average={property.ratingAverage} count={property.ratingCount} />
          </div>
        </div>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{[property.barangay, property.city].filter(Boolean).join(', ')}</span>
        </p>
        <p className="mt-1.5 text-sm">
          {property.fromPrice != null ? (
            <>
              <span className="text-xs text-muted-foreground">From </span>
              <span className="text-lg font-extrabold tabular-nums text-success-ink">{formatPeso(property.fromPrice)}</span>
              <span className="text-xs text-muted-foreground"> / night</span>
            </>
          ) : (
            <span className="text-xs font-medium text-muted-foreground">No rooms yet</span>
          )}
        </p>
      </Link>
      <PhotoLightbox
        items={photos.map<LightboxItem>((src, i) => ({ src, name: `${property.name} photo ${i + 1}`, isImage: true }))}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </div>
  )
}
