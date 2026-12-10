import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { LocationSelect } from '@/components/ui/location-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScheduledDateTime } from '@/components/post-job/ScheduledDateTime'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import { SaveHomePinCheckbox } from '@/components/location/venue-pin-field'
import { useSaveHomePin } from '@/hooks/use-save-home-pin'
import { useRefreshAll } from '@/hooks/use-api'
import { LOCATIONS } from '@/lib/locations'
import { manilaDateTimeInputToApi } from '@/lib/date-time'
import { PAYMENT_METHODS, PAYMENT_LABELS, TIMING_LABELS } from '@/lib/format'
import { useAuth } from '@/lib/auth'
import { loginHref } from '@/components/require-auth'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { JobTiming, MerchantDTO, PaymentMethod, Pin } from '@/types'
import type { ProductSelection } from './product-picker'

export function GenerateGigModal({
  open,
  onClose,
  merchant,
  selection,
}: {
  open: boolean
  onClose: () => void
  merchant: MerchantDTO
  selection: Record<number, ProductSelection>
}) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const refreshAll = useRefreshAll()
  const profileLocation = LOCATIONS.find((item) => item.barangay === user?.barangay && item.city === user?.city) ?? LOCATIONS[0]
  const [locationKey, setLocationKey] = useState(`${profileLocation.barangay}|${profileLocation.city}`)
  const hasHomePin = user?.homeLat != null && user?.homeLng != null
  const [saveAsHome, setSaveAsHome] = useState(true)
  const saveHomePin = useSaveHomePin()
  const [dropoff, setDropoff] = useState<Pin | null>(() =>
    user?.homeLat != null && user?.homeLng != null ? { lat: user.homeLat, lng: user.homeLng, label: null } : null,
  )
  const [landmark, setLandmark] = useState('')
  const [timing, setTiming] = useState<JobTiming>('URGENT')
  const [scheduledAt, setScheduledAt] = useState('')
  const [duration, setDuration] = useState('')
  const [runnerFee, setRunnerFee] = useState('')
  const [isNegotiable, setIsNegotiable] = useState(false)
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(['CASH'])
  const [submitting, setSubmitting] = useState(false)
  const products = merchant.products.filter((item) => selection[item.id]?.quantity > 0)
  const itemSubtotal = products.reduce(
    (sum, item) => sum + item.price * selection[item.id].quantity,
    0,
  )
  const runnerFeeAmount = Number(runnerFee)
  const hasValidRunnerFee = Number.isFinite(runnerFeeAmount) && runnerFeeAmount >= 0.01

  function togglePayment(method: PaymentMethod) {
    setPaymentMethods((current) => current.includes(method)
      ? current.filter((value) => value !== method)
      : [...current, method])
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || paymentMethods.length === 0 || products.length === 0 || !hasValidRunnerFee) return
    if (timing === 'SCHEDULED' && !scheduledAt) {
      toast.error('Pick a date and time.')
      return
    }
    if (!dropoff) {
      toast.error('Drop your delivery pin on the map.')
      return
    }
    const [barangay, city] = locationKey.split('|')
    setSubmitting(true)
    try {
      const job = await api.jobs.createFromMerchant({
        merchantId: merchant.id,
        items: products.map((product) => ({
          productId: product.id,
          quantity: selection[product.id].quantity,
          notes: selection[product.id].notes.trim() || undefined,
        })),
        amount: runnerFeeAmount,
        paymentMethods,
        barangay,
        city,
        landmark: landmark.trim(),
        dropoff: { lat: dropoff.lat, lng: dropoff.lng, label: dropoff.label ?? null },
        timing,
        scheduledAt: timing === 'SCHEDULED' ? manilaDateTimeInputToApi(scheduledAt) : null,
        estimatedDuration: duration.trim() || null,
        isNegotiable,
      })
      await saveHomePin(dropoff, saveAsHome)
      await refreshAll()
      onClose()
      navigate(`/jobs/${job.id}`)
    } catch (error) {
      toast.error('Could not generate gig', {
        description: error instanceof Error ? error.message : 'Please review your details and try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title="Generate delivery gig">
      {user ? (
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
            <section className="rounded-2xl bg-secondary p-3" aria-label="Order summary">
              <h3 className="font-bold">{merchant.name}</h3>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {products.map((product) => (
                  <li key={product.id} className="flex justify-between gap-2">
                    <span>{selection[product.id].quantity} × {product.name}</span>
                    <span>₱{(selection[product.id].quantity * product.price).toFixed(2)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
                <p className="flex justify-between"><span>Estimated item cost</span><strong>₱{itemSubtotal.toFixed(2)}</strong></p>
                <p className="flex justify-between"><span>Runner fee offered</span><strong>{hasValidRunnerFee ? `₱${runnerFeeAmount.toFixed(2)}` : 'Set below'}</strong></p>
                <p className="flex justify-between font-extrabold"><span>Estimated total</span><strong>{hasValidRunnerFee ? `₱${(itemSubtotal + runnerFeeAmount).toFixed(2)}` : 'Set your runner fee'}</strong></p>
              </div>
            </section>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-runner-fee">Runner fee offered (₱)</Label>
              <Input
                id="merchant-runner-fee"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={runnerFee}
                onChange={(event) => setRunnerFee(event.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">You choose the fee offered to the runner. You can discuss changes after a gigster responds.</p>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm font-semibold">
              <span id="runner-fee-negotiable-label">Runner fee is negotiable</span>
              <ToggleSwitch
                aria-labelledby="runner-fee-negotiable-label"
                checked={isNegotiable}
                onChange={setIsNegotiable}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-order-location">Delivery location</Label>
              <LocationSelect id="merchant-order-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-order-landmark">Landmark (optional)</Label>
              <Input id="merchant-order-landmark" value={landmark} onChange={(event) => setLandmark(event.target.value)} />
            </div>
            <LocationPinPicker
              label="Delivery pin"
              value={dropoff}
              onChange={setDropoff}
              showLabelInput
              height={200}
            />
            {!hasHomePin && dropoff ? <SaveHomePinCheckbox checked={saveAsHome} onChange={setSaveAsHome} /> : null}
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
                  id="merchant-order-scheduled"
                  value={scheduledAt}
                  onChange={setScheduledAt}
                  restrictPastDates={false}
                />
              ) : null}
            </fieldset>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-order-duration">Estimated duration (optional)</Label>
              <Input id="merchant-order-duration" value={duration} onChange={(event) => setDuration(event.target.value)} />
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
            <p className="text-xs text-muted-foreground">Posting is free (0 GigCoins). Screening is charged once only after an applicant applies. Item cost is an estimate; the runner fee is your offer and can be negotiated if selected.</p>
          </div>
          <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button className="h-12 w-full font-bold" type="submit" disabled={submitting || paymentMethods.length === 0 || products.length === 0 || !hasValidRunnerFee}>
              {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              Post delivery gig
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 p-5 text-center">
          <p className="text-sm text-muted-foreground">Log in to create a delivery gig from this order.</p>
          <Link to={loginHref(`/merchants/${merchant.id}`)} className={cn(buttonVariants(), 'w-full')}>Log in to continue</Link>
        </div>
      )}
    </BottomSheetModal>
  )
}
