import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { RoutePinPicker } from '@/components/tricycle/route-pin-picker'
import { SaveHomePinCheckbox } from '@/components/location/venue-pin-field'
import { LandmarkInput } from '@/components/location/landmark-input'
import { useRefreshAll } from '@/hooks/use-api'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { useAuth } from '@/lib/auth'
import { manilaDateTimeInputToApi } from '@/lib/date-time'
import { distanceMeters } from '@/lib/geo'
import { PAYMENT_LABELS, PAYMENT_METHODS, TIMING_LABELS } from '@/lib/format'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { JobTiming, PaymentMethod, Pin, TricycleMode } from '@/types'

export function PostTricycleGigSheet({
  mode,
  onClose,
  onCreated,
}: {
  mode: Extract<TricycleMode, 'PASAKAY' | 'PABILI'>
  onClose: () => void
  onCreated?: () => void
}) {
  const { user } = useAuth()
  const { data: settings } = useSystemSettings()
  const refreshAll = useRefreshAll()
  const minRate = settings?.minGigRate ?? 1
  const homePin: Pin | null = user?.homeLat != null && user?.homeLng != null
    ? { lat: user.homeLat, lng: user.homeLng, label: null }
    : null

  const [pickup, setPickup] = useState<Pin | null>(mode === 'PABILI' ? null : homePin)
  const [dropoff, setDropoff] = useState<Pin | null>(mode === 'PABILI' ? homePin : null)
  // "barangay|city" for each pin, starting at the user's home; the server needs both.
  const homePlace = user?.barangay && user?.city ? `${user.barangay}|${user.city}` : ''
  const [pickupPlace, setPickupPlace] = useState(homePlace)
  const [dropoffPlace, setDropoffPlace] = useState(homePlace)
  // Kept apart from the pins so a landmark typed before a pin is dropped is not lost.
  const [pickupLandmark, setPickupLandmark] = useState('')
  const [dropoffLandmark, setDropoffLandmark] = useState('')
  const [anyStore, setAnyStore] = useState(false)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [timing, setTiming] = useState<JobTiming>('URGENT')
  const [scheduledAt, setScheduledAt] = useState('')
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['CASH'])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const effectivePickup = anyStore ? dropoff : pickup
  const effectivePickupPlace = anyStore ? dropoffPlace : pickupPlace
  const effectivePickupLandmark = anyStore ? dropoffLandmark : pickupLandmark
  // The home side of the trip: the pasakay pickup, or where a pabili is brought.
  const homeSidePin = mode === 'PASAKAY' ? pickup : dropoff
  // The server saves the home pin with the ride, so only the choice is sent.
  const [saveAsHome, setSaveAsHome] = useState(true)
  const numberAmount = Number(amount)
  const fee = settings?.tricycleScreeningUnlockCost ?? 10

  function togglePayment(method: PaymentMethod) {
    setPaymentMethods((current) => current.includes(method)
      ? current.filter((value) => value !== method)
      : [...current, method])
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!effectivePickup || !dropoff) {
      setError('Drop both pins on the map so the driver knows where to go.')
      return
    }
    if (!effectivePickupPlace || !dropoffPlace) {
      setError('Choose the barangay for the pickup and the drop-off.')
      return
    }
    if (!effectivePickupLandmark.trim() || !dropoffLandmark.trim()) {
      setError('Add a landmark for the pickup and the drop-off.')
      return
    }
    if (mode === 'PASAKAY' && distanceMeters(effectivePickup, dropoff) < 50) {
      setError('Pickup and drop-off are less than 50 m apart — move the drop-off pin.')
      return
    }
    if (!Number.isFinite(numberAmount) || numberAmount < minRate) {
      setError(`The minimum rate is ₱${minRate}.`)
      return
    }
    if (timing === 'SCHEDULED' && !scheduledAt) {
      setError('Pick a date and time.')
      return
    }
    setSubmitting(true)
    try {
      await api.tricycle.createGig({
        mode,
        description: description.trim(),
        pickup: { lat: effectivePickup.lat, lng: effectivePickup.lng, label: effectivePickupLandmark.trim(), ...splitPlace(effectivePickupPlace) },
        dropoff: { lat: dropoff.lat, lng: dropoff.lng, label: dropoffLandmark.trim(), ...splitPlace(dropoffPlace) },
        amount: numberAmount,
        isNegotiable,
        timing,
        scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
        paymentMethods,
        saveAsHome,
      })
      await refreshAll()
      onCreated?.()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please review your details and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal
      isOpen
      onClose={onClose}
      title={mode === 'PASAKAY' ? 'Book a Pasakay' : 'Post a Pabili'}
    >
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          {mode === 'PABILI' ? (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm font-semibold">
              Any store near me
              <ToggleSwitch checked={anyStore} onChange={setAnyStore} aria-label="Any store near me" />
            </label>
          ) : null}

          <RoutePinPicker
            pickup={pickup}
            dropoff={dropoff}
            onPickupChange={setPickup}
            onDropoffChange={setDropoff}
            hidePickup={anyStore}
            pickupLabel={mode === 'PASAKAY' ? 'Pickup' : 'Where to buy'}
            dropoffLabel={mode === 'PASAKAY' ? 'Drop-off' : 'Where to bring it'}
          />
          <div className="grid gap-3">
            {anyStore ? null : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="tricycle-pickup-barangay">
                  {mode === 'PASAKAY' ? 'Pickup barangay' : 'Where to buy: barangay'}
                </Label>
                <LocationSelect id="tricycle-pickup-barangay" value={pickupPlace} onValueChange={setPickupPlace} required ariaLabel="Pickup barangay" />
              </div>
            )}
            {anyStore ? null : (
              <LandmarkInput
                id="tricycle-pickup-landmark"
                label={mode === 'PASAKAY' ? 'Pickup landmark' : 'Where to buy: landmark'}
                value={pickupLandmark}
                onChange={setPickupLandmark}
                required
              />
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tricycle-dropoff-barangay">
                {mode === 'PASAKAY' ? 'Drop-off barangay' : 'Where to bring it: barangay'}
              </Label>
              <LocationSelect id="tricycle-dropoff-barangay" value={dropoffPlace} onValueChange={setDropoffPlace} required ariaLabel="Drop-off barangay" />
            </div>
            <LandmarkInput
              id="tricycle-dropoff-landmark"
              label={mode === 'PASAKAY' ? 'Drop-off landmark' : 'Where to bring it: landmark'}
              value={dropoffLandmark}
              onChange={setDropoffLandmark}
              required
            />
          </div>
          {!homePin && homeSidePin ? <SaveHomePinCheckbox checked={saveAsHome} onChange={setSaveAsHome} /> : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tricycle-description">
              {mode === 'PASAKAY' ? 'Ride details' : 'What to buy / errand details'}
            </Label>
            <Textarea
              id="tricycle-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={mode === 'PASAKAY'
                ? 'e.g. 2 passengers to the barangay hall'
                : 'e.g. 1 kilo pork, 2 sachets soy sauce — budget ₱300'}
              maxLength={2000}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tricycle-amount">
              {mode === 'PASAKAY' ? 'Fare offer (₱)' : 'Errand fee (₱)'}
            </Label>
            <Input
              id="tricycle-amount"
              type="number"
              inputMode="decimal"
              min={minRate}
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">Minimum ₱{minRate}. The driver can counter-offer.</p>
          </div>

          <div className="flex items-center justify-between gap-3 text-sm font-semibold">
            <span id="tricycle-negotiable-label">Rate is negotiable</span>
            <ToggleSwitch
              aria-labelledby="tricycle-negotiable-label"
              checked={isNegotiable}
              onChange={setIsNegotiable}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>When?</Label>
            <Select value={timing} onValueChange={(value) => setTiming((value as JobTiming) ?? 'URGENT')}>
              <SelectTrigger aria-label="When do you need it?" className="h-11 w-full rounded-xl">
                <SelectValue>{TIMING_LABELS[timing]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TIMING_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {timing === 'SCHEDULED' ? (
              <ScheduledDateTime id="tricycle-scheduled" value={scheduledAt} onChange={setScheduledAt} />
            ) : null}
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
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold',
                    paymentMethods.includes(method)
                      ? 'border-primary bg-primary/10 text-[var(--accent-ink)]'
                      : 'border-border',
                  )}
                >
                  {PAYMENT_LABELS[method]}
                </button>
              ))}
            </div>
          </fieldset>

          <p className="text-xs text-muted-foreground">
            Screening fee: {fee} GigCoins, charged only when you review applicants
          </p>
          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            type="submit"
            className="h-12 w-full font-bold"
            disabled={submitting || paymentMethods.length === 0}
          >
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {mode === 'PASAKAY' ? 'Find a tricycle' : 'Post Pabili'}
          </Button>
        </div>
      </form>
    </BottomSheetModal>
  )
}

/** "Banaba|Bamban" (a LocationSelect value) → the pin's barangay and city. */
function splitPlace(place: string): { barangay: string; city: string } {
  const [barangay, city] = place.split('|')
  return { barangay, city }
}
