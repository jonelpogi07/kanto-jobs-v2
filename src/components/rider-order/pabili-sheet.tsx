import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { Textarea } from '@/components/ui/textarea'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { LandmarkInput } from '@/components/location/landmark-input'
import { RoutePinPicker } from '@/components/tricycle/route-pin-picker'
import { PaymentMethodPicker } from '@/components/rider-order/payment-method-picker'
import { useCodStatus, useDeliveryQuote, useRefreshAll } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { LOCATIONS } from '@/lib/locations'
import { formatPeso } from '@/lib/rider-order'
import { api } from '@/services/api'
import type { Pin, RiderPaymentMethod } from '@/types'

const OPEN_EVENT = 'kanto:open-pabili'

/** Open the Pabili sheet from anywhere (Tricycle banner, voice search). */
export function openPabiliSheet() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

/** Buy-and-bring: item lines, budget, store pin, drop-off, quote, payment. */
export function PabiliSheet() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const refreshAll = useRefreshAll()
  const profileLocation = LOCATIONS.find((item) => item.barangay === user?.barangay && item.city === user?.city) ?? LOCATIONS[0]
  const homePin: Pin | null = user?.homeLat != null && user?.homeLng != null
    ? { lat: user.homeLat, lng: user.homeLng, label: null }
    : null

  const [open, setOpen] = useState(false)
  const [itemLines, setItemLines] = useState<string[]>([''])
  const [budget, setBudget] = useState('')
  const [anyStore, setAnyStore] = useState(false)
  const [storeLabel, setStoreLabel] = useState('')
  const [pickup, setPickup] = useState<Pin | null>(null)
  const [dropoff, setDropoff] = useState<Pin | null>(homePin)
  const [dropoffPlace, setDropoffPlace] = useState(`${profileLocation.barangay}|${profileLocation.city}`)
  const [dropoffLandmark, setDropoffLandmark] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<RiderPaymentMethod>('ONLINE_PAYMENT')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const listener = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, listener)
    return () => window.removeEventListener(OPEN_EVENT, listener)
  }, [])

  const storePin = anyStore ? dropoff : pickup
  const { data: quote, error: quoteError } = useDeliveryQuote(storePin, dropoff)
  const budgetAmount = Number(budget)
  const total = (Number.isFinite(budgetAmount) ? budgetAmount : 0) + (quote?.deliveryFee ?? 0)
  const { data: cod } = useCodStatus(total)
  const items = itemLines.map((line) => line.trim()).filter(Boolean)

  function setLine(index: number, value: string) {
    setItemLines((lines) => lines.map((line, i) => (i === index ? value : line)))
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!storePin || !dropoff) {
      toast.error('Drop the store pin and your drop-off pin on the map.')
      return
    }
    if (!anyStore && !storeLabel.trim()) {
      toast.error('Tell the rider which store to go to.')
      return
    }
    if (!dropoffPlace) {
      toast.error('Choose the barangay of your drop-off.')
      return
    }
    if (!dropoffLandmark.trim()) {
      toast.error('Add a landmark for the drop-off.')
      return
    }
    if (items.length === 0) {
      toast.error('List at least one item to buy.')
      return
    }
    if (!Number.isFinite(budgetAmount) || budgetAmount < 1) {
      toast.error('Set the estimated item budget.')
      return
    }
    if (!quote) {
      toast.error('Wait for the delivery fee, then try again.')
      return
    }
    const [barangay, city] = dropoffPlace.split('|')
    setSubmitting(true)
    try {
      const order = await api.pabiliOrders.place({
        items,
        estimatedBudget: budgetAmount,
        pickup: { lat: storePin.lat, lng: storePin.lng, label: anyStore ? 'Any store near me' : storeLabel.trim() },
        dropoff: { lat: dropoff.lat, lng: dropoff.lng, label: dropoffLandmark.trim() },
        barangay,
        city,
        landmark: dropoffLandmark.trim(),
        notes: notes.trim() || undefined,
        paymentMethod,
      })
      await refreshAll()
      setOpen(false)
      navigate(`/pabili/${order.id}`)
    } catch (cause) {
      toast.error('Could not place the Pabili', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={() => setOpen(false)} title="Delivery/Pabili">
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="flex flex-col gap-2">
            <Label>What to buy</Label>
            {itemLines.map((line, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input value={line} onChange={(event) => setLine(index, event.target.value)} placeholder="e.g. 1 kilo pork" maxLength={120} />
                {itemLines.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Remove item"
                    onClick={() => setItemLines((lines) => lines.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setItemLines((lines) => [...lines, ''])}>
              <Plus className="size-4" aria-hidden="true" />
              Add item
            </Button>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pabili-budget">Estimated item budget (₱)</Label>
            <Input
              id="pabili-budget"
              type="number"
              inputMode="decimal"
              min={1}
              step="0.01"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">You pay this budget plus the delivery fee to your rider.</p>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm font-semibold">
            Any store near me
            <ToggleSwitch checked={anyStore} onChange={setAnyStore} aria-label="Any store near me" />
          </label>

          {anyStore ? null : (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pabili-store">Store name</Label>
              <Input id="pabili-store" value={storeLabel} onChange={(event) => setStoreLabel(event.target.value)} placeholder="e.g. Mang Inasal, Poblacion" maxLength={80} required />
            </div>
          )}

          <RoutePinPicker
            pickup={pickup}
            dropoff={dropoff}
            onPickupChange={setPickup}
            onDropoffChange={setDropoff}
            hidePickup={anyStore}
            pickupLabel="Where to buy"
            dropoffLabel="Where to bring it"
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pabili-barangay">Drop-off barangay</Label>
            <LocationSelect id="pabili-barangay" value={dropoffPlace} onValueChange={setDropoffPlace} required ariaLabel="Drop-off barangay" />
          </div>
          <LandmarkInput id="pabili-landmark" label="Drop-off landmark" value={dropoffLandmark} onChange={setDropoffLandmark} required />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pabili-notes">Notes (optional)</Label>
            <Textarea id="pabili-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} />
          </div>

          {quote ? (
            <div className="flex flex-col gap-1 rounded-xl bg-secondary p-3 text-sm">
              <p className="flex justify-between"><span>Item budget</span><span>{formatPeso(budgetAmount)}</span></p>
              <p className="flex justify-between">
                <span>Delivery fee{quote.distanceEstimated ? ' (estimated)' : ''}</span>
                <span>{formatPeso(quote.deliveryFee)}</span>
              </p>
              <p className="flex justify-between font-extrabold"><span>Total payable to rider</span><span>{formatPeso(total)}</span></p>
              <p className="text-xs text-muted-foreground">{quote.distanceKm.toFixed(1)} km</p>
            </div>
          ) : null}

          {quoteError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              {quoteError instanceof Error ? quoteError.message : 'Could not get a delivery fee.'}
            </p>
          ) : null}

          <PaymentMethodPicker cod={cod} value={paymentMethod} onChange={setPaymentMethod} />
        </div>

        <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="submit" className="h-12 w-full font-bold" disabled={submitting || !quote || Boolean(quoteError)}>
            {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            Place Pabili
          </Button>
        </div>
      </form>
    </BottomSheetModal>
  )
}
