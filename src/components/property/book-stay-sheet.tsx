import { useState } from 'react'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'
import { loginHref } from '@/components/require-auth'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import { ApiError } from '@/services/token'
import { formatNights, formatPeso, PAYMENT_LABELS, PAYMENT_METHODS } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PaymentMethod, PropertyDTO, RoomTypeDTO } from '@/types'

interface BookStaySheetProps {
  open: boolean
  onClose: () => void
  /** Called on 409 (rooms taken): the page revalidates availability and closes the sheet. */
  onConflict: () => void
  property: PropertyDTO
  room: RoomTypeDTO
  checkIn: string
  checkOut: string
  guests: number
}

/** Books the room, then opens the stay's chat thread. Payment happens at the property. */
export function BookStaySheet({ open, onClose, onConflict, property, room, checkIn, checkOut, guests }: BookStaySheetProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const maxUnits = Math.max(1, room.freeUnits ?? 1)
  const [quantity, setQuantity] = useState(1)
  const [guestCount, setGuestCount] = useState(Math.min(Math.max(guests, 1), room.maxGuests))
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [negotiable, setNegotiable] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const nights = Math.max(1, Math.round(
    (new Date(`${checkOut}T00:00:00Z`).getTime() - new Date(`${checkIn}T00:00:00Z`).getTime()) / 86_400_000,
  ))
  const total = room.pricePerNight * nights * quantity
  const feePercent = property.completionFeePercent ?? 10
  const serviceFee = total > 0 ? Math.ceil(total * feePercent / 100) : 0
  const clientTotal = total + serviceFee

  function changeQuantity(next: number) {
    const q = Math.min(maxUnits, Math.max(1, next))
    setQuantity(q)
    setGuestCount((g) => Math.min(g, room.maxGuests * q))
  }

  async function submit() {
    if (!user) return
    setSubmitting(true)
    try {
      const booking = await api.stays.book({
        roomTypeId: room.id,
        checkIn,
        checkOut,
        quantity,
        guests: guestCount,
        paymentMethod,
        negotiable,
      })
      toast.success('Stay booked. Pay at the property.')
      onClose()
      if (booking.threadId != null) navigate(`/messages/${booking.threadId}`)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && !e.message.includes("can't take bookings")) { // the low-balance 409 has its own message
        toast.error('No longer available', { description: 'Someone else took the last room. Pick another room or dates.' })
        onConflict()
      } else {
        toast.error('Could not book the stay', { description: e instanceof Error && e.message ? e.message : 'Please try again.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Book your stay">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {room.photos.length > 0 ? (
          <ul className="flex gap-2 overflow-x-auto">
            {room.photos.map((photo, i) => (
              <li key={photo} className="h-28 w-40 shrink-0 overflow-hidden rounded-xl bg-secondary">
                <button type="button" aria-label={`View ${room.name} photo ${i + 1}`}
                  onClick={() => setLightboxIndex(i)} className="size-full cursor-zoom-in">
                  <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div>
          <p className="font-extrabold">{property.name}</p>
          <p className="text-xs text-muted-foreground">
            {room.name} · {checkIn} to {checkOut} · {formatNights(checkIn, checkOut)}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Rooms</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label="Fewer rooms" disabled={quantity <= 1}
              onClick={() => changeQuantity(quantity - 1)}>−</Button>
            <span className="w-8 text-center text-sm font-bold">{quantity}</span>
            <Button variant="outline" size="icon-sm" aria-label="More rooms" disabled={quantity >= maxUnits}
              onClick={() => changeQuantity(quantity + 1)}>+</Button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Guests</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label="Fewer guests" disabled={guestCount <= 1}
              onClick={() => setGuestCount((g) => Math.max(1, g - 1))}>−</Button>
            <span className="w-8 text-center text-sm font-bold">{guestCount}</span>
            <Button variant="outline" size="icon-sm" aria-label="More guests" disabled={guestCount >= room.maxGuests * quantity}
              onClick={() => setGuestCount((g) => Math.min(room.maxGuests * quantity, g + 1))}>+</Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Up to {room.maxGuests} guests per room.</p>

        <div>
          <p className="mb-2 text-sm font-semibold">Payment at the property</p>
          <div className="flex gap-2" role="group" aria-label="Payment method">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                aria-pressed={paymentMethod === method}
                onClick={() => setPaymentMethod(method)}
                className={cn(
                  'h-9 flex-1 rounded-full border px-3 text-xs font-semibold',
                  paymentMethod === method
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-card text-muted-foreground',
                )}
              >
                {PAYMENT_LABELS[method]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span id="stay-negotiable-label" className="text-sm font-medium">Open to price negotiation</span>
          <ToggleSwitch aria-labelledby="stay-negotiable-label" checked={negotiable} onChange={setNegotiable} />
        </div>

        <div className="space-y-1 border-t border-border pt-3 text-sm">
          <p className="flex justify-between"><span>Stay total ({formatPeso(room.pricePerNight)} × {nights} × {quantity})</span><span>{formatPeso(total)}</span></p>
          {serviceFee > 0 ? (
            <p className="flex justify-between"><span>Service fee ({feePercent}%)</span><span>{formatPeso(serviceFee)}</span></p>
          ) : null}
          <p className="flex justify-between text-base font-extrabold"><span>Total to pay at the property</span><span>{formatPeso(clientTotal)}</span></p>
        </div>
        <p className="text-xs text-muted-foreground">Pay at the property. Kanto does not collect payment.</p>
      </div>

      <div className="border-t border-border p-4">
        {user ? (
          <Button className="h-12 w-full font-bold" disabled={submitting}
            onClick={() => void submit()}>
            {submitting ? 'Booking…' : 'Confirm booking'}
          </Button>
        ) : (
          <Link to={loginHref(`/properties/${property.id}`)} className={cn(buttonVariants(), 'h-12 w-full font-bold')}>
            Log in to book
          </Link>
        )}
      </div>
      <PhotoLightbox
        immersive
        items={room.photos.map<LightboxItem>((src, i) => ({ src, name: `${room.name} photo ${i + 1}`, isImage: true }))}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onIndexChange={setLightboxIndex}
      />
    </BottomSheetModal>
  )
}
