import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { useRefreshAll } from '@/hooks/use-api'
import { useSaveHomePin } from '@/hooks/use-save-home-pin'
import { VenuePinField } from '@/components/location/venue-pin-field'
import { LOCATIONS } from '@/lib/locations'
import { manilaDateTimeInputToApi } from '@/lib/date-time'
import { PAYMENT_METHODS, PAYMENT_LABELS, TIMING_LABELS } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { loginHref } from '@/components/require-auth'
import { api } from '@/services/api'
import type { JobTiming, PaymentMethod, Pin, ServiceProviderDTO } from '@/types'
import { useSystemSettings } from '@/hooks/use-system-settings'

export function BookServiceModal({
  open,
  onClose,
  provider,
  packageIds,
}: {
  open: boolean
  onClose: () => void
  provider: ServiceProviderDTO
  packageIds: number[]
}) {
  const { user } = useAuth()
  const { data: systemSettings } = useSystemSettings()
  const catalogPostCost = provider.gigPostCost ?? systemSettings?.standardGigPostCost ?? 1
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
  const [venue, setVenue] = useState<Pin | null | undefined>(homePin)
  const [saveAsHome, setSaveAsHome] = useState(true)
  const saveHomePin = useSaveHomePin()
  const [submitting, setSubmitting] = useState(false)
  const selected = provider.packages.filter((item) => packageIds.includes(item.id))
  const total = selected.reduce((sum, item) => sum + item.rate, 0)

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
    if (!venue) {
      toast.error('Set where the service should happen.')
      return
    }
    const [barangay, city] = locationKey.split('|')
    setSubmitting(true)
    try {
      const job = await api.jobs.createFromService({
        providerId: provider.id,
        packageIds: selected.map((item) => item.id),
        paymentMethods,
        barangay,
        city,
        landmark: landmark.trim(),
        locationLat: venue.lat,
        locationLng: venue.lng,
        timing,
        scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
        estimatedDuration: duration.trim() || null,
      })
      await saveHomePin(venue, saveAsHome)
      await refreshAll()
      onClose()
      navigate(`/jobs/${job.id}`)
    } catch (error) {
      toast.error('Could not book service', {
        description: error instanceof Error ? error.message : 'Please review your details and try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Book a service">
      {user ? (
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            <section className="rounded-2xl bg-secondary p-3" aria-label="Booking summary">
              <h3 className="font-bold">{provider.name}</h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {selected.map((item) => (
                  <li key={item.id} className="flex justify-between gap-2">
                    <span>{item.name}</span><span>₱{item.rate.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex justify-between border-t border-border pt-2 font-extrabold">
                <span>Service rate</span><span>₱{total.toFixed(2)}</span>
              </p>
            </section>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-booking-location">Service location</Label>
              <LocationSelect id="service-booking-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-booking-landmark">Landmark (optional)</Label>
              <Input id="service-booking-landmark" value={landmark} onChange={(event) => setLandmark(event.target.value)} />
            </div>
            <VenuePinField
              kind="service"
              homePin={homePin}
              value={venue}
              onChange={setVenue}
              saveAsHome={saveAsHome}
              onSaveAsHomeChange={setSaveAsHome}
            />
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
                  id="service-booking-scheduled"
                  value={scheduledAt}
                  onChange={setScheduledAt}
                  restrictPastDates={false}
                />
              ) : null}
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-booking-duration">Estimated duration (optional)</Label>
              <Input id="service-booking-duration" value={duration} onChange={(event) => setDuration(event.target.value.slice(0, 40))} />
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
            <p className="text-xs text-muted-foreground">This direct request is visible only to you, your selected service provider, and admins. Posting uses {catalogPostCost} GigCoin{catalogPostCost !== 1 ? 's' : ''}.</p>
          </div>
          <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button className="h-12 w-full font-bold" type="submit" disabled={submitting || paymentMethods.length === 0 || selected.length === 0 || user.gigCoins < catalogPostCost}>
              {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {user.gigCoins < catalogPostCost ? 'Not enough GigCoins' : 'Send direct booking request'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 p-5 text-center">
          <p className="text-sm text-muted-foreground">Log in to request this service.</p>
          <Link to={loginHref(`/services/${provider.id}`)} className={cn(buttonVariants(), 'w-full')}>Log in to continue</Link>
        </div>
      )}
    </BottomSheetModal>
  )
}
