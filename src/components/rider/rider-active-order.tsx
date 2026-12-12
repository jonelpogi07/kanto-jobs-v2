import { useRef, useState } from 'react'
import { Loader2, MessageCircle, Paperclip } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { useMerchantOrder, usePabiliOrder } from '@/hooks/use-api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { codAmountDue, formatPeso } from '@/lib/rider-order'
import { uploadOrderProof } from '@/lib/upload'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { MerchantOrderDTO, PabiliOrderDTO, RiderJobDTO } from '@/types'

/** Delivery orders start at the store, Pabili orders at the pickup pin. */
function pickupOf(order: MerchantOrderDTO | PabiliOrderDTO) {
  return 'merchantLat' in order
    ? { lat: order.merchantLat, lng: order.merchantLng, label: order.merchantName }
    : { lat: order.pickupLat, lng: order.pickupLng, label: order.pickupLabel }
}

/** The order a rider is holding, with the step actions for its status. */
export function RiderActiveOrder({ job, onChanged }: { job: RiderJobDTO; onChanged: () => Promise<unknown> }) {
  const delivery = useMerchantOrder(job.kind === 'DELIVERY' ? job.id : null)
  const pabili = usePabiliOrder(job.kind === 'PABILI' ? job.id : null)
  const order = job.kind === 'DELIVERY' ? delivery.data : pabili.data
  const fileRef = useRef<HTMLInputElement>(null)
  const [receiptUrl, setReceiptUrl] = useState('')
  const [actualTotal, setActualTotal] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDrop, setConfirmDrop] = useState(false)

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      await onChanged()
    } catch (cause) {
      toast.error('Could not update the order', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  async function uploadReceipt(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      setReceiptUrl(await uploadOrderProof(file))
      toast.success('Receipt uploaded')
    } catch (cause) {
      toast.error('Could not upload the receipt', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  if (!order) {
    return <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin" aria-hidden="true" /></div>
  }

  const isDelivery = job.kind === 'DELIVERY'
  const status = order.status
  const cod = order.paymentMethod === 'COD'
  const due = codAmountDue(order, !isDelivery)
  const dueText = `${due.upTo ? 'up to ' : ''}${formatPeso(due.amount)}`

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3" aria-label="Active order">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{isDelivery ? 'Delivery' : 'Pabili'}</p>
          <p className="truncate font-semibold">{order.dropoffLabel ?? `${order.barangay}, ${order.city}`}</p>
          <p className="truncate text-xs text-muted-foreground">
            {order.rider ? `${cod ? 'COD' : 'GCash'} · ${cod ? dueText : formatPeso(order.totalPayable)}` : order.status}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">{status.replaceAll('_', ' ').toLowerCase()}</span>
      </div>

      <RiderLiveMap
        pickup={pickupOf(order)}
        dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }}
        rider={order.riderLocation}
        height={160}
      />

      {status === 'PENDING_PAYMENT' ? (
        <div className="flex flex-col gap-2 rounded-xl bg-secondary p-3">
          <p className="text-sm font-semibold">
            {order.paymentSubmittedAt ? 'Client says they paid' : 'Waiting for the client to pay'}
          </p>
          {order.referenceNumber ? <p className="text-xs text-muted-foreground">GCash ref {order.referenceNumber}</p> : null}
          {order.proofUrl ? (
            <img src={order.proofUrl} alt="Payment proof" className="w-full rounded-lg border border-border object-contain" />
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button
              className="h-10 font-bold"
              disabled={busy || !order.paymentSubmittedAt}
              onClick={() => void run(() => isDelivery ? api.merchantOrders.confirmPayment(job.id) : api.pabiliOrders.confirmPayment(job.id), 'Payment confirmed')}
            >
              Confirm payment
            </Button>
            <Button
              variant="outline"
              className="h-10"
              disabled={busy || !order.paymentSubmittedAt}
              onClick={() => void run(() => isDelivery ? api.merchantOrders.notReceived(job.id) : api.pabiliOrders.notReceived(job.id), 'Marked as not received')}
            >
              Not received
            </Button>
          </div>
          {!order.paymentSubmittedAt ? (
            <Button variant="ghost" className="h-9 text-destructive" disabled={busy} onClick={() => setConfirmDrop(true)}>
              Drop order
            </Button>
          ) : null}
        </div>
      ) : null}

      {isDelivery && status === 'READY_FOR_PICKUP' ? (
        <Button className="h-10 w-full font-bold" disabled={busy} onClick={() => void run(() => api.merchantOrders.pickedUp(job.id), 'Marked as picked up')}>
          Picked up
        </Button>
      ) : null}

      {!isDelivery && status === 'BUYING' ? (
        <div className="flex flex-col gap-2 rounded-xl bg-secondary p-3">
          <Label>Receipt photo</Label>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void uploadReceipt(event.target.files?.[0])} />
          <Button type="button" variant="outline" className="w-fit" disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Paperclip className="size-4" aria-hidden="true" />}
            {receiptUrl ? 'Receipt attached · change' : 'Attach receipt'}
          </Button>
          <Label htmlFor="rider-actual-total">Actual item total (₱)</Label>
          <Input
            id="rider-actual-total"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={actualTotal}
            onChange={(event) => setActualTotal(event.target.value)}
          />
          <Button
            className="h-10 w-full font-bold"
            disabled={busy || !receiptUrl || !actualTotal}
            onClick={() => void run(
              () => api.pabiliOrders.receipt(job.id, { receiptUrl, actualItemTotal: Number(actualTotal) }),
              'Receipt sent',
            )}
          >
            Send receipt
          </Button>
        </div>
      ) : null}

      {(isDelivery && status === 'PICKED_UP') || (!isDelivery && status === 'DELIVERING') ? (
        <Button
          className="h-10 w-full font-bold"
          disabled={busy}
          onClick={() => void run(() => isDelivery ? api.merchantOrders.delivered(job.id) : api.pabiliOrders.delivered(job.id), 'Order delivered')}
        >
          {cod ? `Delivered · Collect ${formatPeso(due.amount)}` : 'Delivered'}
        </Button>
      ) : null}

      {order.chatThreadId ? (
        <Link to={`/messages/${order.chatThreadId}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 font-bold')}>
          <MessageCircle aria-hidden="true" />
          Message your client
        </Link>
      ) : null}

      <Link to={isDelivery ? `/orders/${job.id}` : `/pabili/${job.id}`} className="text-center text-xs font-semibold text-[var(--accent-ink)]">
        Open the order
      </Link>
      <ConfirmDialog
        open={confirmDrop}
        onOpenChange={setConfirmDrop}
        title="Drop this order?"
        description="The client has not paid yet. The order goes back to other riders."
        confirmLabel="Drop order"
        intent="destructive"
        loading={busy}
        onConfirm={async () => {
          setConfirmDrop(false)
          await run(() => isDelivery ? api.merchantOrders.drop(job.id) : api.pabiliOrders.drop(job.id), 'Order dropped')
        }}
      />
    </section>
  )
}
