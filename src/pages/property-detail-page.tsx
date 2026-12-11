import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, BedDouble, Loader2, MapPin, Minus, Plus, Users } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/layout/app-shell'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'
import { DistanceLine } from '@/components/location/distance-line'
import { BookStaySheet } from '@/components/property/book-stay-sheet'
import { useProperty } from '@/hooks/use-api'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useGoBack } from '@/hooks/use-go-back'
import { manilaDateKey } from '@/lib/date-time'
import { formatPeso, formatTimeOfDay, PROPERTY_TYPE_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { RoomTypeDTO } from '@/types'
import { ReportListingButton } from '@/components/listing-report-button'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'

/** Each photo once, in order. The cover is usually also photos[0], which is what showed it twice. */
const uniquePhotos = (...lists: Array<ReadonlyArray<string | null | undefined>>) =>
  [...new Set(lists.flat().filter((url): url is string => Boolean(url)))]

/** Swipeable photo strip, one photo per view. Tapping a photo opens it in the lightbox. */
function Gallery({ photos, label, ratio, onOpen }: { photos: string[]; label: string; ratio: string; onOpen: (index: number) => void }) {
  const [active, setActive] = useState(0)
  return (
    <div className="relative">
      <ul
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {photos.map((photo, i) => (
          <li key={photo} className={cn('w-full shrink-0 snap-center bg-secondary', ratio)}>
            <button type="button" aria-label={`View ${label} photo ${i + 1} of ${photos.length}`}
              onClick={() => onOpen(i)} className="size-full cursor-zoom-in">
              <img src={photo} alt="" loading={i === 0 ? 'eager' : 'lazy'} className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {photos.length > 1 ? (
        <span aria-hidden="true" className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white tabular-nums">
          {Math.min(active, photos.length - 1) + 1} / {photos.length}
        </span>
      ) : null}
    </div>
  )
}

export function PropertyDetailPage() {
  const { id } = useParams()
  const propertyId = Number(id)
  const [searchParams] = useSearchParams()
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') ?? '')
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') ?? '')
  const [guests, setGuests] = useState(1)
  const [guestsDraft, setGuestsDraft] = useState<string | null>(null) // what's typed while editing; null = show `guests`
  const [booking, setBooking] = useState<RoomTypeDTO | null>(null)
  const [lightbox, setLightbox] = useState<{ name: string; photos: string[]; index: number } | null>(null)
  const dated = Boolean(checkIn && checkOut && checkOut > checkIn && checkIn >= (manilaDateKey(new Date()) ?? ''))
  const today = manilaDateKey(new Date()) ?? ''
  const { data: property, error, isLoading, mutate } = useProperty(
    propertyId,
    dated ? { checkIn, checkOut } : undefined,
  )
  useDocumentTitle(property ? property.name : 'Property')
  const handleBack = useGoBack('/explore?tab=properties')

  if (!Number.isFinite(propertyId)) {
    return <Navigate to="/explore?tab=properties" replace />
  }
  if (isLoading && !property) {
    return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /><span className="sr-only">Loading property</span></div>
  }
  if (error || !property) {
    return (
      <>
        <PageHeader title="Property not found" action={<Link to="/explore?tab=properties" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Explore</Link>} />
        <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {error?.message ?? 'This property may have been removed.'}
        </p>
      </>
    )
  }

  const rooms = property.rooms.filter((room) => room.isActive)
  const gallery = uniquePhotos([property.thumbnailImage], property.photos)
  const checkInTime = formatTimeOfDay(property.checkInTime)
  const checkOutTime = formatTimeOfDay(property.checkOutTime)

  return (
    <>
      <PageHeader
        title={property.name}
        action={
          <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={handleBack} className="ml-2">
            <ArrowLeft aria-hidden="true" />
          </Button>
        }
      />
      <main className="flex-1 pb-28">
        {gallery.length > 0 ? (
          <Gallery photos={gallery} label={property.name} ratio="aspect-[4/3]"
            onOpen={(index) => setLightbox({ name: property.name, photos: gallery, index })} />
        ) : (
          <div className="flex h-40 items-center justify-center bg-secondary text-muted-foreground">
            <BedDouble className="size-10" aria-hidden="true" />
          </div>
        )}

        <div className="space-y-6 px-4 py-5">
          <section className="space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--accent-ink)]">{PROPERTY_TYPE_LABELS[property.type]}</span>
              {property.isVerified ? <VerifiedBadge compact /> : null}
            </div>
            <h1 className="text-2xl leading-tight font-extrabold text-balance">{property.name}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <RatingInline average={property.ratingAverage} count={property.ratingCount} />
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                {[property.barangay, property.city].filter(Boolean).join(', ')}
              </p>
            </div>
            <DistanceLine target={property.lat != null && property.lng != null ? { lat: property.lat, lng: property.lng } : null} />
            {property.description ? <p className="pt-1 text-sm leading-relaxed text-muted-foreground">{property.description}</p> : null}
          </section>

          <dl className="grid grid-cols-2 divide-x divide-border rounded-2xl border border-border bg-card">
            <div className="px-4 py-3">
              <dt className="text-xs text-muted-foreground">Check-in from</dt>
              <dd className="text-sm font-bold">{checkInTime ?? 'Any time'}</dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-xs text-muted-foreground">Check-out by</dt>
              <dd className="text-sm font-bold">{checkOutTime ?? 'Any time'}</dd>
            </div>
          </dl>

          <section aria-labelledby="your-stay" className="space-y-3">
            <h2 id="your-stay" className="text-lg font-extrabold">Your stay</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="stay-check-in" className="text-xs font-semibold">Check-in</Label>
                <DatePicker id="stay-check-in" aria-label="Check-in date" placeholder="Add date" value={checkIn} min={today}
                  onChange={setCheckIn} className="mt-1 h-11 rounded-xl border-border font-normal" />
              </div>
              <div>
                <Label htmlFor="stay-check-out" className="text-xs font-semibold">Check-out</Label>
                <DatePicker id="stay-check-out" aria-label="Check-out date" placeholder="Add date" value={checkOut}
                  min={checkIn > today ? checkIn : today} onChange={setCheckOut} className="mt-1 h-11 rounded-xl border-border font-normal" />
              </div>
            </div>
            {checkIn && checkOut && !dated ? (
              <p role="alert" className="text-xs text-destructive">Check-out must be after check-in.</p>
            ) : null}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2">
              <span className="text-sm font-semibold">Guests</span>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="icon-sm" aria-label="Fewer guests" disabled={guests <= 1}
                  onClick={() => { setGuestsDraft(null); setGuests((g) => Math.max(1, g - 1)) }}><Minus aria-hidden="true" /></Button>
                <input type="text" inputMode="numeric" aria-label="Number of guests" value={guestsDraft ?? String(guests)}
                  onChange={(e) => {
                    // Let the field go empty while typing; only a real number >= 1 is committed.
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 3)
                    setGuestsDraft(digits)
                    if (Number(digits) >= 1) setGuests(Number(digits))
                  }}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => setGuestsDraft(null)}
                  className="h-9 w-12 rounded-lg border border-border bg-background text-center text-sm font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                <Button variant="outline" size="icon-sm" aria-label="More guests"
                  onClick={() => { setGuestsDraft(null); setGuests((g) => g + 1) }}><Plus aria-hidden="true" /></Button>
              </div>
            </div>
          </section>

          <section aria-labelledby="rooms-heading" className="space-y-3">
            <h2 id="rooms-heading" className="text-lg font-extrabold">Rooms</h2>
            {rooms.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No rooms are available right now.</p>
            ) : (
              <ul className="space-y-4">
                {rooms.map((room) => {
                  const soldOut = room.freeUnits != null && room.freeUnits < 1
                  const tooSmall = room.maxGuests < guests
                  const roomPhotos = uniquePhotos(room.photos)
                  return (
                    <li key={room.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                      {roomPhotos.length > 0 ? (
                        <Gallery photos={roomPhotos} label={room.name} ratio="aspect-[16/10]"
                          onOpen={(index) => setLightbox({ name: room.name, photos: roomPhotos, index })} />
                      ) : null}
                      <div className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base leading-snug font-extrabold">{room.name}</h3>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                              <Users className="size-3.5" aria-hidden="true" />
                              Up to {room.maxGuests} guests
                            </p>
                          </div>
                          <p className="shrink-0 text-right">
                            <span className="text-lg font-extrabold tabular-nums">{formatPeso(room.pricePerNight)}</span>
                            <span className="block text-[11px] text-muted-foreground">per night</span>
                          </p>
                        </div>
                        {room.description ? <p className="line-clamp-2 text-sm text-muted-foreground">{room.description}</p> : null}
                        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                          <span className={cn('text-xs font-medium', soldOut ? 'text-destructive' : room.freeUnits == null ? 'text-muted-foreground' : 'text-success-ink')}>
                            {room.freeUnits == null ? 'Add dates to see availability' : soldOut ? 'Sold out' : `${room.freeUnits} left`}
                          </span>
                          <Button size="sm" className="font-bold" disabled={!dated || soldOut || tooSmall}
                            onClick={() => setBooking(room)}>
                            {tooSmall ? 'Too many guests' : 'Book'}
                          </Button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          <ReportListingButton kind="PROPERTY" targetId={property.id} title={property.name} />
        </div>
      </main>

      {booking ? (
        <BookStaySheet
          open
          onClose={() => setBooking(null)}
          onConflict={() => { setBooking(null); void mutate() }}
          property={property}
          room={booking}
          checkIn={checkIn}
          checkOut={checkOut}
          guests={guests}
        />
      ) : null}

      <PhotoLightbox
        immersive
        items={(lightbox?.photos ?? []).map<LightboxItem>((src, i) => ({ src, name: `${lightbox?.name} photo ${i + 1}`, isImage: true }))}
        index={lightbox?.index ?? null}
        onClose={() => setLightbox(null)}
        onIndexChange={(index) => setLightbox((current) => (current ? { ...current, index } : null))}
      />
    </>
  )
}
