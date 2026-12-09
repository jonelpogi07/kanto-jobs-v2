import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { openHomePinSheet } from '@/components/home-location-sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { useRefreshAll } from '@/hooks/use-api'
import { LOCATIONS } from '@/lib/locations'
import { manilaDateTimeInputToApi } from '@/lib/date-time'
import { PAYMENT_METHODS, PAYMENT_LABELS, TIMING_LABELS } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { loginHref } from '@/components/require-auth'
import { api } from '@/services/api'
import type { JobTiming, NearbyGigsterDTO, PaymentMethod, Pin } from '@/types'

export function BookGigsterModal({
  open,
  onClose,
  gigster,
  serviceIds,
}: {
  open: boolean
  onClose: () => void
  gigster: NearbyGigsterDTO
  serviceIds: number[]
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const refreshAll = useRefreshAll()
  const profileLocation = LOCATIONS.find((item) => item.barangay === user?.barangay && item.city === user?.city) ?? LOCATIONS[0]
  const [locationKey, setLocationKey] = useState(`${profileLocation.barangay}|${profileLocation.city}`)
  const [landmark, setLandmark] = useState('')
  const [timing, setTiming] = useState<JobTiming>('FLEXIBLE')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('')
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['CASH'])
  const homePin: Pin | null = user?.homeLat != null && user?.homeLng != null
    ? { lat: user.homeLat, lng: user.homeLng }
    : null
  const [gigPinSource, setGigPinSource] = useState<'home' | 'custom'>(homePin ? 'home' : 'custom')
  const [customPin, setCustomPin] = useState<Pin | null>(null)
  const bookingPin = gigPinSource === 'home' ? homePin : customPin
  const [submitting, setSubmitting] = useState(false)
  // A ref flips at once on the first tap, so a second tap cannot start a second request.
  const submitLockRef = useRef(false)
  const selected = (gigster.services ?? []).filter((service) => serviceIds.includes(service.id))
  const total = selected.reduce((sum, service) => sum + service.rate, 0)

  function togglePayment(method: PaymentMethod) {
    setPaymentMethods((current) => current.includes(method)
      ? current.filter((value) => value !== method)
      : [...current, method])
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || paymentMethods.length === 0 || selected.length === 0) return
    if (timing === 'SCHEDULED' && !scheduledAt) {
      toast.error('Pick a date and time.')
      return
    }
    if (!bookingPin) {
      toast.error('Set the service location first.')
      return
    }
    if (submitLockRef.current) return
    submitLockRef.current = true
    const [barangay, city] = locationKey.split('|')
    setSubmitting(true)
    try {
      const job = await api.jobs.createFromGigster({
        gigsterId: gigster.id,
        serviceIds: selected.map((service) => service.id),
        paymentMethods,
        barangay,
        city,
        landmark: landmark.trim(),
        locationLat: bookingPin.lat,
        locationLng: bookingPin.lng,
        timing,
        scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
        estimatedDuration: duration.trim() || null,
      })
      await refreshAll()
      onClose()
      navigate(`/jobs/${job.id}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.includes('Set your home location')) {
        onClose()
        openHomePinSheet()
        return
      }
      toast.error('Could not book gigster', {
        description: message || 'Please review your details and try again.',
      })
    } finally {
      submitLockRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title={`Book ${gigster.fullName}`}>
      {user ? (
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            <section className="rounded-2xl bg-secondary p-3" aria-label="Booking summary">
              <ul className="space-y-1 text-xs text-muted-foreground">
                {selected.map((service) => (
                  <li key={service.id} className="flex justify-between gap-2">
                    <span>{service.name}</span><span>₱{service.rate.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex justify-between border-t border-border pt-2 font-extrabold">
                <span>Service rate</span><span>₱{total.toFixed(2)}</span>
              </p>
            </section>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gigster-booking-location">Service location</Label>
              <LocationSelect id="gigster-booking-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gigster-booking-landmark">Landmark (optional)</Label>
              <Input id="gigster-booking-landmark" value={landmark} onChange={(event) => setLandmark(event.target.value)} />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">Service location pin</legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={gigPinSource === 'home'}
                  disabled={!homePin}
                  onClick={() => setGigPinSource('home')}
                  className={`rounded-xl border px-2 py-1.5 text-xs font-semibold ${gigPinSource === 'home' ? 'border-primary bg-primary/10 text-[var(--accent-ink)]' : 'border-border'}`}
                >
                  Use my home pin
                </button>
                <button
                  type="button"
                  aria-pressed={gigPinSource === 'custom'}
                  onClick={() => setGigPinSource('custom')}
                  className={`rounded-xl border px-2 py-1.5 text-xs font-semibold ${gigPinSource === 'custom' ? 'border-primary bg-primary/10 text-[var(--accent-ink)]' : 'border-border'}`}
                >
                  Set a different spot
                </button>
              </div>
              {gigPinSource === 'custom' || !homePin ? (
                <LocationPinPicker value={customPin} onChange={setCustomPin} height={160} />
              ) : null}
            </fieldset>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">When do you need it?</legend>
              <Select value={timing} onValueChange={(value) => setTiming(value as JobTiming)}>
                <SelectTrigger aria-label="When do you need it?" className="h-11 w-full rounded-xl">
                  <SelectValue>{TIMING_LABELS[timing]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TIMING_LABELS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
              {timing === 'SCHEDULED' ? (
                <ScheduledDateTime
                  id="gigster-booking-scheduled"
                  value={scheduledAt}
                  onChange={setScheduledAt}
                  restrictPastDates={false}
                />
              ) : null}
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gigster-booking-duration">Estimated duration (optional)</Label>
              <Input id="gigster-booking-duration" value={duration} onChange={(event) => setDuration(event.target.value.slice(0, 40))} />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">Payment method</legend>
              <div className="flex gap-2">
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    aria-pressed={paymentMethods.includes(method)}
                    onClick={() => togglePayment(method)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${paymentMethods.includes(method) ? 'border-primary bg-primary/10 text-[var(--accent-ink)]' : 'border-border'}`}
                  >
                    {PAYMENT_LABELS[method]}
                  </button>
                ))}
              </div>
              {paymentMethods.length === 0 ? <p className="text-xs text-destructive">Choose at least one payment method.</p> : null}
            </fieldset>
            <p className="text-xs text-muted-foreground">
              This direct booking is visible only to you, {gigster.fullName}, and admins.
            </p>
          </div>
          <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button className="h-12 w-full font-bold" type="submit" disabled={submitting || paymentMethods.length === 0 || selected.length === 0}>
              {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Send direct booking request
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 p-5 text-center">
          <p className="text-sm text-muted-foreground">Log in to book this gigster.</p>
          <Link to={loginHref('/explore')} className={cn(buttonVariants(), 'w-full')}>Log in to continue</Link>
        </div>
      )}
    </BottomSheetModal>
  )
}
