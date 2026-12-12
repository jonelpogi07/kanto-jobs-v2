import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Loader2, Paperclip } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatPeso, secondsLeft } from '@/lib/rider-order'
import { uploadOrderProof } from '@/lib/upload'
import { api } from '@/services/api'
import type { MerchantOrderDTO, PabiliOrderDTO } from '@/types'

/** Pay the rider directly: GCash details, reference and proof, before the payment window closes. */
export function PayRiderSheet({
  order,
  kind,
  onClose,
  onPaid,
}: {
  order: MerchantOrderDTO | PabiliOrderDTO
  kind: 'DELIVERY' | 'PABILI'
  onClose: () => void
  onPaid?: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [reference, setReference] = useState(order.referenceNumber ?? '')
  const [proofUrl, setProofUrl] = useState<string | null>(order.proofUrl)
  const [uploading, setUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const rider = order.rider
  const left = secondsLeft(order.paymentDeadline, now)
  const alreadySubmitted = Boolean(order.paymentSubmittedAt)
  const itemLine = kind === 'DELIVERY'
    ? { label: 'Item subtotal', value: (order as MerchantOrderDTO).itemSubtotal }
    : { label: 'Item budget', value: (order as PabiliOrderDTO).estimatedBudget }

  async function copyNumber() {
    if (!rider?.gcashNumber) return
    try {
      await navigator.clipboard.writeText(rider.gcashNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy the number')
    }
  }

  async function pickProof(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      setProofUrl(await uploadOrderProof(file))
      toast.success('Proof uploaded')
    } catch (cause) {
      toast.error('Could not upload proof', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  async function submit() {
    const ref = reference.trim()
    if (!ref) {
      toast.error('Enter your GCash reference number')
      return
    }
    if (!proofUrl) {
      toast.error('Attach a screenshot of your payment')
      return
    }
    setSubmitting(true)
    try {
      if (kind === 'DELIVERY') await api.merchantOrders.payment(order.id, { referenceNumber: ref, proofUrl })
      else await api.pabiliOrders.payment(order.id, { referenceNumber: ref, proofUrl })
      toast.success(alreadySubmitted ? 'New proof sent' : 'Payment sent to your rider')
      onPaid?.()
      onClose()
    } catch (cause) {
      toast.error('Could not send your payment', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomSheetModal isOpen onClose={onClose} title={alreadySubmitted ? 'Send new proof' : 'Pay your rider'}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        <section className="rounded-2xl bg-secondary p-3" aria-label="Payment breakdown">
          <div className="space-y-1 text-sm">
            <p className="flex justify-between"><span>{itemLine.label}</span><span>{formatPeso(itemLine.value)}</span></p>
            <p className="flex justify-between"><span>Delivery fee</span><span>{formatPeso(order.deliveryFee)}</span></p>
            <p className="flex justify-between border-t border-border pt-1 font-extrabold">
              <span>Total payable to rider</span>
              <span>{formatPeso(order.totalPayable)}</span>
            </p>
          </div>
        </section>

        {left > 0 ? (
          <p className="text-sm text-muted-foreground">
            Pay within {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} or the rider is released.
          </p>
        ) : null}

        {rider ? (
          <section className="flex flex-col gap-2 rounded-2xl border border-border p-3" aria-label="Rider GCash">
            <p className="text-sm font-bold">{rider.gcashAccountName ?? rider.name}</p>
            {rider.gcashQrUrl ? (
              <img src={rider.gcashQrUrl} alt="Rider GCash QR code" className="mx-auto size-48 rounded-xl object-contain" />
            ) : null}
            {rider.gcashNumber ? (
              <div className="flex items-center justify-center gap-2">
                <span className="text-sm tabular-nums">{rider.gcashNumber}</span>
                <button
                  type="button"
                  onClick={() => void copyNumber()}
                  aria-label="Copy GCash number"
                  className="flex size-7 items-center justify-center rounded border border-input hover:bg-secondary"
                >
                  {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rider-order-ref">GCash reference number</Label>
          <Input
            id="rider-order-ref"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="From your GCash receipt"
            maxLength={100}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Payment proof</Label>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="flex w-fit items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary disabled:opacity-50"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Paperclip className="size-4" aria-hidden="true" />}
            {proofUrl ? 'Proof attached · change' : 'Attach screenshot'}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void pickProof(event)} />
        </div>
      </div>

      <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button className="h-12 w-full font-bold" disabled={submitting || uploading} onClick={() => void submit()}>
          {submitting ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {alreadySubmitted ? 'Send new proof' : "I've paid"}
        </Button>
      </div>
    </BottomSheetModal>
  )
}
