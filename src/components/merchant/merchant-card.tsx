import { Link } from 'react-router'
import { MapPin, Store } from 'lucide-react'
import type { MerchantDTO } from '@/types'
import { MERCHANT_CATEGORY_LABELS } from '@/lib/format'
import { RatingInline } from '@/components/rating'
import { DistanceLine } from '@/components/location/distance-line'
import { cn } from '@/lib/utils'

export function MerchantCard({ merchant }: { merchant: MerchantDTO }) {
  const contents = (
    <>
      <div className="relative aspect-[16/9] overflow-hidden bg-secondary">
        {merchant.bannerImage ? (
          <img src={merchant.bannerImage} alt="" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <Store className="size-10" aria-hidden="true" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--accent-ink)]">
          {merchant.categories.map((cat) => (
            <span key={cat} className="inline-block mr-1">{MERCHANT_CATEGORY_LABELS[cat]}</span>
          ))}
        </span>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-base font-extrabold">{merchant.name}</h3>
            <p className="truncate text-sm text-muted-foreground">{merchant.tagline || 'Local neighborhood store'}</p>
          </div>
          <RatingInline average={merchant.ratingAverage} count={merchant.ratingCount} />
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1 truncate">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            {merchant.barangay}, {merchant.city.split(',')[0]}
          </span>
          <span className="shrink-0">{merchant.prepTimeMin}–{merchant.prepTimeMax} min</span>
        </div>
        <DistanceLine target={merchant.lat != null && merchant.lng != null ? { lat: merchant.lat, lng: merchant.lng } : null} />
        <div className="flex items-center justify-between text-xs">
          <span className={cn('font-bold', merchant.acceptingOrders ? 'text-success-ink' : 'text-muted-foreground')}>
            {merchant.acceptingOrders ? 'OPEN' : 'CLOSED'}
          </span>
          <span className={cn('font-semibold', merchant.lat == null && 'text-warning-ink')}>
            {merchant.lat == null ? 'Store location not set' : merchant.open24Hours ? 'Open 24 hours' : `${merchant.openTime}–${merchant.closeTime}`}
          </span>
        </div>
      </div>
    </>
  )

  const className = cn(
    'block overflow-hidden rounded-2xl border border-border bg-card transition-opacity',
    !merchant.acceptingOrders && 'cursor-not-allowed opacity-55',
  )

  return merchant.acceptingOrders ? (
    <Link to={`/merchants/${merchant.id}`} className={className}>{contents}</Link>
  ) : (
    <article aria-disabled="true" className={className}>{contents}</article>
  )
}
