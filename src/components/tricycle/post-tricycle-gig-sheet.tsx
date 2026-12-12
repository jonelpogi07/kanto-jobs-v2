import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { RoutePinPicker } from '@/components/tricycle/route-pin-picker'
import { SaveHomePinCheckbox } from '@/components/location/venue-pin-field'
import { LandmarkInput } from '@/components/location/landmark-input'
import { useRefreshAll } from '@/hooks/use-api'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { useAuth } from '@/lib/auth'
import { distanceMeters } from '@/lib/geo'
import { PASAKAY_LABEL, PASAKAY_PAYMENT_LINE, PAYMENT_LABELS } from '@/lib/format'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { PaymentMethod, Pin } from '@/types'

const PASAKAY_PAYMENTS: PaymentMethod[] = ['CASH', 'GCASH']

/** Book a Pasakay: every ride is a private, ride-now trip. */
export function PostTricycleGigSheet({
  onClose,
  onCreated,
}: {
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

  const [pickup, setPickup] = useState<Pin | null>(homePin)
  const [dropoff, setDropoff] = useState<Pin | null>(null)
  // "barangay|city" for each pin, starting at the user's home; the server needs both.
  const homePlace = user?.barangay && user?.city ? `${user.barangay}|${user.city}` : ''
  const [pickupPlace, setPickupPlace] = useState(homePlace)
  const [dropoffPlace, setDropoffPlace] = useState(homePlace)
  // Kept apart from the pins so a landmark typed before a pin is dropped is not lost.
  const [pickupLandmark, setPickupLandmark] = useState('')
  const [dropoffLandmark, setDropoffLandmark] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [saveAsHome, setSaveAsHome] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const numberAmount = Number(amount)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!pickup || !dropoff) {
      setError('Drop both pins on the map so the driver knows where to go.')
      return
    }
    if (!pickupPlace || !dropoffPlace) {
      setError('Choose the barangay for the pickup and the drop-off.')
      return
    }
    if (!pickupLandmark.trim() || !dropoffLandmark.trim()) {
      setError('Add a landmark for the pickup and the drop-off.')
      return
    }
    if (distanceMeters(pickup, dropoff) < 50) {
      setError('Pickup and drop-off are less than 50 m apart — move the drop-off pin.')
      return
    }
    if (!Number.isFinite(numberAmount) || numberAmount < minRate) {
      setError(`The minimum rate is ₱${minRate}.`)
      return
    }
    setSubmitting(true)
    try {
      await api.tricycle.createGig({
        mode: 'PASAKAY',
        description: description.trim(),
        pickup: { lat: pickup.lat, lng: pickup.lng, label: pickupLandmark.trim(), ...splitPlace(pickupPlace) },
        dropoff: { lat: dropoff.lat, lng: dropoff.lng, label: dropoffLandmark.trim(), ...splitPlace(dropoffPlace) },
        amount: numberAmount,
        isNegotiable,
        paymentMethods: [paymentMethod],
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
    <BottomSheetModal isOpen onClose={onClose} title="Book a Pasakay">
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          <p className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)]">
            {PASAKAY_LABEL}
          </p>

          <RoutePinPicker
            pickup={pickup}
            dropoff={dropoff}
            onPickupChange={setPickup}
            onDropoffChange={setDropoff}
            pickupLabel="Pickup"
            dropoffLabel="Drop-off"
          />
          <div className="grid gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tricycle-pickup-barangay">Pickup barangay</Label>
              <LocationSelect id="tricycle-pickup-barangay" value={pickupPlace} onValueChange={setPickupPlace} required ariaLabel="Pickup barangay" />
            </div>
            <LandmarkInput
              id="tricycle-pickup-landmark"
              label="Pickup landmark"
              value={pickupLandmark}
              onChange={setPickupLandmark}
              required
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tricycle-dropoff-barangay">Drop-off barangay</Label>
              <LocationSelect id="tricycle-dropoff-barangay" value={dropoffPlace} onValueChange={setDropoffPlace} required ariaLabel="Drop-off barangay" />
            </div>
            <LandmarkInput
              id="tricycle-dropoff-landmark"
              label="Drop-off landmark"
              value={dropoffLandmark}
              onChange={setDropoffLandmark}
              required
            />
          </div>
          {!homePin && pickup ? <SaveHomePinCheckbox checked={saveAsHome} onChange={setSaveAsHome} /> : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tricycle-description">Ride details</Label>
            <Textarea
              id="tricycle-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="e.g. 2 passengers to the barangay hall"
              maxLength={2000}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tricycle-amount">Fare offer (₱)</Label>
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

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Payment method</legend>
            <div className="flex gap-2">
              {PASAKAY_PAYMENTS.map((method) => (
                <button
                  key={method}
                  type="button"
                  aria-pressed={paymentMethod === method}
                  onClick={() => setPaymentMethod(method)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold',
                    paymentMethod === method
                      ? 'border-primary bg-primary/10 text-[var(--accent-ink)]'
                      : 'border-border',
                  )}
                >
                  {PAYMENT_LABELS[method]}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{PASAKAY_PAYMENT_LINE}</p>
          </fieldset>

          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
        <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="submit" className="h-12 w-full font-bold" disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            Find a tricycle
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
