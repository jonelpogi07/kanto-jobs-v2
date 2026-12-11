import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { ArrowLeft, BedDouble, Loader2, MapPin } from 'lucide-react'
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
import { formatPeso, PROPERTY_TYPE_LABELS } from '@/lib/format'
import type { RoomTypeDTO } from '@/types'
import { ReportListingButton } from '@/components/listing-report-button'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'

export function PropertyDetailPage() {
  const { id } = useParams()
  const propertyId = Number(id)
  const [searchParams] = useSearchParams()
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') ?? '')
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') ?? '')
  const [guests, setGuests] = useState(1)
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
        <section className="flex items-center gap-4 border-b border-border p-4">
          <div className="size-24 shrink-0 overflow-hidden rounded-2xl bg-secondary">
            {property.thumbnailImage ? (
              <button type="button" aria-label={`View ${property.name} cover photo`} className="size-full cursor-zoom-in"
                onClick={() => {
                  const cover = property.thumbnailImage as string
                  // The cover is normally photos[0]; fall back to it alone if it isn't in the list.
                  const index = property.photos.indexOf(cover)
                  setLightbox(index >= 0
                    ? { name: property.name, photos: property.photos, index }
                    : { name: property.name, photos: [cover], index: 0 })
                }}>
                <img src={property.thumbnailImage} alt="" className="size-full object-cover" />
              </button>
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground"><BedDouble className="size-10" aria-hidden="true" /></div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--accent-ink)]">{PROPERTY_TYPE_LABELS[property.type]}</span>
              {property.isVerified ? <VerifiedBadge compact /> : null}
            </div>
            <h1 className="mt-1 text-xl font-extrabold">{property.name}</h1>
            <RatingInline average={property.ratingAverage} count={property.ratingCount} />
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" aria-hidden="true" />
              {[property.barangay, property.city].filter(Boolean).join(', ')}
            </p>
            <DistanceLine target={property.lat != null && property.lng != null ? { lat: property.lat, lng: property.lng } : null} />
          </div>
        </section>

        <div className="space-y-4 px-4 py-4">
          {property.description ? <p className="text-sm leading-relaxed text-muted-foreground">{property.description}</p> : null}
          <p className="text-sm text-muted-foreground">
            Check-in {property.checkInTime ?? 'any time'} · Check-out {property.checkOutTime ?? 'any time'}
          </p>
          {property.photos.length > 0 ? (
            <ul className="flex gap-2 overflow-x-auto">
              {property.photos.map((photo, i) => (
                <li key={photo} className="size-24 shrink-0 overflow-hidden rounded-xl bg-secondary">
                  <button type="button" aria-label={`View ${property.name} photo ${i + 1}`}
                    onClick={() => setLightbox({ name: property.name, photos: property.photos, index: i })} className="size-full cursor-zoom-in">
                    <img src={photo} alt="" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <div className="text-xs font-semibold">
              <Label htmlFor="stay-check-in" className="text-xs font-semibold">Check-in</Label>
              <DatePicker id="stay-check-in" aria-label="Check-in date" placeholder="Check-in" value={checkIn} min={today}
                onChange={setCheckIn} className="mt-1 h-10 rounded-xl border-border font-normal" />
            </div>
            <div className="text-xs font-semibold">
              <Label htmlFor="stay-check-out" className="text-xs font-semibold">Check-out</Label>
              <DatePicker id="stay-check-out" aria-label="Check-out date" placeholder="Check-out" value={checkOut}
                min={checkIn > today ? checkIn : today} onChange={setCheckOut} className="mt-1 h-10 rounded-xl border-border font-normal" />
            </div>
            <label className="col-span-2 text-xs font-semibold">
              Guests
              <input type="number" min={1} value={guests}
                onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 h-10 w-full rounded-xl border border-border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </label>
          </div>
          {checkIn && checkOut && !dated ? (
            <p className="text-xs text-destructive">Check-out must be after check-in.</p>
          ) : null}

          <h2 className="text-lg font-extrabold">Rooms</h2>
          {rooms.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No rooms are available right now.</p>
          ) : (
            <ul className="space-y-3">
              {rooms.map((room) => {
                const soldOut = room.freeUnits != null && room.freeUnits < 1
                const tooSmall = room.maxGuests < guests
                return (
                  <li key={room.id} className="rounded-2xl border border-border p-3">
                    {room.photos.length > 0 ? (
                      <ul className="mb-3 flex gap-2 overflow-x-auto">
                        {room.photos.map((photo, i) => (
                          <li key={photo} className="h-28 w-40 shrink-0 overflow-hidden rounded-xl bg-secondary">
                            <button type="button" aria-label={`View ${room.name} photo ${i + 1}`}
                              onClick={() => setLightbox({ name: room.name, photos: room.photos, index: i })} className="size-full cursor-zoom-in">
                              <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-extrabold">{room.name}</p>
                        {room.description ? <p className="truncate text-xs text-muted-foreground">{room.description}</p> : null}
                        <p className="mt-1 text-xs text-muted-foreground">Up to {room.maxGuests} guests</p>
                      </div>
                      <p className="shrink-0 text-sm font-bold">{formatPeso(room.pricePerNight)}<span className="text-xs font-normal text-muted-foreground"> / night</span></p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {room.freeUnits == null ? 'Choose dates for availability' : soldOut ? 'Sold out' : `${room.freeUnits} left`}
                      </span>
                      <Button size="sm" className="font-bold" disabled={!dated || soldOut || tooSmall}
                        onClick={() => setBooking(room)}>
                        {tooSmall ? 'Too many guests' : 'Book'}
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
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
        items={(lightbox?.photos ?? []).map<LightboxItem>((src, i) => ({ src, name: `${lightbox?.name} photo ${i + 1}`, isImage: true }))}
        index={lightbox?.index ?? null}
        onClose={() => setLightbox(null)}
        onIndexChange={(index) => setLightbox((current) => (current ? { ...current, index } : null))}
      />
    </>
  )
}
