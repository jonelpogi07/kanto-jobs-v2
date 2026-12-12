import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Loader2, MessageCircle, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Countdown } from '@/components/explore/mine/store-orders'
import { OrderStepTracker } from '@/components/rider-order/order-step-tracker'
import { PayRiderSheet } from '@/components/rider-order/pay-rider-sheet'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { StarInput } from '@/components/rating'
import { useGoBack } from '@/hooks/use-go-back'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useMerchantOrder, usePabiliOrder, useRefreshAll } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { TARGET_REPORT_REASONS, TARGET_REPORT_REASON_LABELS, type TargetReportReason } from '@/lib/legal'
import { DELIVERY_STEPS, DELIVERY_STEPS_COD, PABILI_STEPS, PABILI_STEPS_COD, codAmountDue, formatPeso, isClosedOrder, secondsLeft } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { MerchantOrderDTO, PabiliOrderDTO } from '@/types'

type Kind = 'DELIVERY' | 'PABILI'

const STATUS_COPY: Record<string, string> = {
  PENDING_MERCHANT: 'Waiting for the store',
  SEARCHING_RIDER: 'Looking for a rider',
  PENDING_PAYMENT: 'Pay your rider',
  PREPARING: 'Preparing your order',
  READY_FOR_PICKUP: 'Ready for pickup',
  PICKED_UP: 'On the way',
  BUYING: 'Your rider is buying',
  DELIVERING: 'On the way',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'The store declined your order',
  CANCELLED: 'Order cancelled',
  EXPIRED: 'Order expired',
}

const IN_FLIGHT = ['SEARCHING_RIDER', 'PENDING_PAYMENT', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'BUYING', 'DELIVERING']

/** One client order page for both kinds: tracker, payment, map, chat, report, rating. */
export function RiderOrderPage({ kind, title, backPath }: { kind: Kind; title: string; backPath: string }) {
  const { id } = useParams()
  const orderId = Number(id)
  const navigate = useNavigate()
  const goBack = useGoBack(backPath)
  const { user } = useAuth()
  const delivery = useMerchantOrder(kind === 'DELIVERY' ? orderId : null)
  const pabili = usePabiliOrder(kind === 'PABILI' ? orderId : null)
  const { data, isLoading, error, mutate } = kind === 'DELIVERY' ? delivery : pabili
  const refreshAll = useRefreshAll()
  const [paying, setPaying] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState<TargetReportReason | null>(null)
  const [note, setNote] = useState('')
  const [reporting, setReporting] = useState(false)
  const [ratingOpen, setRatingOpen] = useState(false)
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [rating, setRating] = useState(false)
  const [rated, setRated] = useState(false)

  const isDelivery = kind === 'DELIVERY'
  const order = data as MerchantOrderDTO | PabiliOrderDTO | undefined
  useDocumentTitle(order ? (isDelivery ? `Order from ${(order as MerchantOrderDTO).merchantName}` : 'Your Pabili') : title)

  async function cancelOrder() {
    setCancelling(true)
    try {
      if (isDelivery) await api.merchantOrders.cancel(orderId)
      else await api.pabiliOrders.cancel(orderId)
      toast.success('Order cancelled')
      setConfirmCancel(false)
      await mutate()
      await refreshAll()
    } catch (cause) {
      toast.error('Could not cancel', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setCancelling(false)
    }
  }

  async function reportRider() {
    if (!reason) return
    setReporting(true)
    try {
      const request = { reason, note: note.trim() || undefined }
      if (isDelivery) await api.merchantOrders.report(orderId, request)
      else await api.pabiliOrders.report(orderId, request)
      toast.success('Report sent to admin')
      setReportOpen(false)
      setReason(null)
      setNote('')
    } catch (cause) {
      toast.error('Could not send report', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setReporting(false)
    }
  }

  async function submitRating() {
    if (stars < 1) {
      toast.error('Pick a star rating first')
      return
    }
    setRating(true)
    try {
      const request = { rating: stars, comment: comment.trim() }
      if (isDelivery) await api.merchantOrders.rate(orderId, request)
      else await api.pabiliOrders.rate(orderId, request)
      toast.success('Thanks for rating your rider')
      setRated(true)
      setRatingOpen(false)
      await refreshAll()
    } catch (cause) {
      if (cause instanceof Error && cause.message.includes('already rated')) setRated(true)
      toast.error('Could not send your rating', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setRating(false)
    }
  }

  const header = (
    <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-2 pt-[env(safe-area-inset-top)] border-b border-border bg-background/95 px-4 backdrop-blur">
      <Button variant="ghost" size="sm" onClick={goBack} aria-label="Back"><ArrowLeft className="size-4" /></Button>
      <h1 className="truncate text-lg font-extrabold">{title}</h1>
    </header>
  )

  if (isLoading) return <div className="min-h-dvh">{header}<div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div></div>
  if (error || !order) {
    return (
      <div className="min-h-dvh">
        {header}
        <div className="p-6 text-center">
          <p className="font-semibold">Order not found</p>
          <Button className="mt-3" onClick={() => navigate(backPath)}>Go back</Button>
        </div>
      </div>
    )
  }

  const isClient = user?.id === order.clientId
  const cod = order.paymentMethod === 'COD'
  const steps = isDelivery
    ? (cod ? DELIVERY_STEPS_COD : DELIVERY_STEPS)
    : (cod ? PABILI_STEPS_COD : PABILI_STEPS)
  const closed = isClosedOrder(order.status)
  const showMap = Boolean(order.rider) && IN_FLIGHT.includes(order.status)
  const canCancel = order.status === 'SEARCHING_RIDER'
    || (order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt)
    || (isDelivery && order.status === 'PENDING_MERCHANT')
  const awaitingProof = order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt && order.notReceivedCount > 0
  const paymentLeft = secondsLeft(order.paymentDeadline, new Date())
  const pickup = isDelivery
    ? { lat: (order as MerchantOrderDTO).merchantLat, lng: (order as MerchantOrderDTO).merchantLng, label: (order as MerchantOrderDTO).merchantName }
    : { lat: (order as PabiliOrderDTO).pickupLat, lng: (order as PabiliOrderDTO).pickupLng, label: (order as PabiliOrderDTO).pickupLabel }
  const pabiliReceipt = isDelivery ? null : (order as PabiliOrderDTO)
  const due = codAmountDue(order, !isDelivery)

  return (
    <div className="min-h-dvh bg-background">
      {header}
      <main className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-10">
        <section className={cn('rounded-2xl border p-4', closed ? 'border-destructive/30 bg-destructive/5' : 'border-primary/30 bg-primary/5')} aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {isDelivery ? (order as MerchantOrderDTO).merchantName : 'Pabili'}
          </p>
          <p className="mt-1 text-xl font-extrabold">{STATUS_COPY[order.status] ?? order.status}</p>
          {order.status === 'PENDING_MERCHANT' ? <Countdown deadline={(order as MerchantOrderDTO).merchantDeadline} label="The store replies within" /> : null}
          {order.status === 'SEARCHING_RIDER' ? <p className="mt-1 text-sm text-muted-foreground">Nearby riders see your order now.</p> : null}
          {order.status === 'PENDING_PAYMENT' ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {order.paymentSubmittedAt ? 'Your proof is with your rider.' : `Pay within ${Math.floor(paymentLeft / 60)} min, or your rider is released.`}
            </p>
          ) : null}
          {order.status === 'REJECTED_BY_MERCHANT' && order.declineReason ? <p className="mt-2 text-sm">{order.declineReason}</p> : null}
        </section>

        {!closed ? (
          <section className="rounded-2xl border border-border bg-card p-4">
            <OrderStepTracker steps={steps} status={order.status} />
          </section>
        ) : null}

        {awaitingProof ? (
          <p role="status" className="rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
            Your rider did not receive your payment. Send proof once more.
          </p>
        ) : null}

        {isClient && order.status === 'PENDING_PAYMENT' && !cod && !order.paymentSubmittedAt ? (
          <Button className="h-11 w-full font-bold" onClick={() => setPaying(true)}>
            Pay your rider
          </Button>
        ) : null}

        {showMap && order.rider ? (
          <RiderLiveMap pickup={pickup} dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }} rider={order.riderLocation} />
        ) : null}

        <section className="rounded-2xl bg-secondary p-4" aria-label="Order details">
          {isDelivery ? (
            <ul className="space-y-1 text-sm">
              {(order as MerchantOrderDTO).items.map((item) => (
                <li key={item.productId} className="flex justify-between gap-2">
                  <span>{item.quantity} × {item.productName}</span>
                  <span>{formatPeso(item.quantity * item.unitPrice)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="space-y-1 text-sm">
              {(order as PabiliOrderDTO).items.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
            </ul>
          )}
          <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
            <p className="flex justify-between">
              <span>{isDelivery ? 'Item subtotal' : 'Item budget'}</span>
              <span>{formatPeso(isDelivery ? (order as MerchantOrderDTO).itemSubtotal : (order as PabiliOrderDTO).estimatedBudget)}</span>
            </p>
            <p className="flex justify-between">
              <span>Delivery fee{order.distanceEstimated ? ' (estimated)' : ''}</span>
              <span>{formatPeso(order.deliveryFee)}</span>
            </p>
            <p className="flex justify-between font-bold"><span>{cod ? 'Pay at the door' : 'Total payable to rider'}</span><span>{cod && due.upTo ? 'up to ' : ''}{formatPeso(cod ? due.amount : order.totalPayable)}</span></p>
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>{cod ? 'Cash on delivery' : 'GCash to your rider'}</span>
              {order.referenceNumber ? <span>Ref {order.referenceNumber}</span> : null}
            </p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {isDelivery ? 'Deliver to' : 'Bring to'} {order.dropoffLabel ?? `${order.barangay}, ${order.city}`} · {order.distanceKm.toFixed(1)} km
          </p>
          {order.rider ? (
            <p className="mt-2 text-sm">
              Rider: <strong>{order.rider.name}</strong>
              {order.rider.plateNumber ? <span className="text-muted-foreground"> · {order.rider.plateNumber}</span> : null}
            </p>
          ) : null}
        </section>

        {pabiliReceipt?.actualItemTotal != null ? (
          <section className="rounded-2xl border border-border bg-card p-4" aria-label="Receipt">
            <h2 className="text-sm font-bold">Receipt from your rider</h2>
            {pabiliReceipt.receiptUrl ? (
              <img src={pabiliReceipt.receiptUrl} alt="Store receipt" className="mt-2 w-full rounded-xl border border-border object-contain" />
            ) : null}
            <p className="mt-2 flex justify-between text-sm"><span>Actual items</span><span>{formatPeso(pabiliReceipt.actualItemTotal)}</span></p>
            {!cod && pabiliReceipt.changeDue != null && pabiliReceipt.changeDue > 0 ? (
              <p className="flex justify-between text-sm font-bold text-success-ink"><span>Change due</span><span>{formatPeso(pabiliReceipt.changeDue)}</span></p>
            ) : null}
            {!cod && pabiliReceipt.extraDue != null && pabiliReceipt.extraDue > 0 ? (
              <p className="flex justify-between text-sm font-bold text-warning-ink"><span>Extra due</span><span>{formatPeso(pabiliReceipt.extraDue)}</span></p>
            ) : null}
          </section>
        ) : null}

        {isClient ? (
          <div className="flex flex-col gap-2">
            {order.chatThreadId ? (
              <Link to={`/messages/${order.chatThreadId}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-11 font-bold')}>
                <MessageCircle aria-hidden="true" />
                Message your rider
              </Link>
            ) : null}
            {canCancel ? (
              <Button variant="destructive" className="h-11 font-semibold" onClick={() => setConfirmCancel(true)} disabled={cancelling}>
                Cancel order
              </Button>
            ) : null}
            {order.canReportRider && order.rider ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setReportOpen(true)}>
                Report rider
              </Button>
            ) : null}
            {order.status === 'DELIVERED' && !rated ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setRatingOpen(true)}>
                <Star aria-hidden="true" />
                Rate your rider
              </Button>
            ) : null}
          </div>
        ) : null}
      </main>

      {paying ? <PayRiderSheet order={order} kind={kind} onClose={() => setPaying(false)} onPaid={() => void mutate()} /> : null}

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this order?"
        description="You have not paid anyone yet, so nothing is charged."
        confirmLabel="Cancel order"
        intent="destructive"
        loading={cancelling}
        onConfirm={cancelOrder}
      />

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Report {order.rider?.name ?? 'your rider'}</DialogTitle>
            <DialogDescription>Tell admin what went wrong. They can suspend the rider.</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Reason" className="flex flex-col gap-2">
            {TARGET_REPORT_REASONS.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={reason === value}
                onClick={() => setReason(value)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors',
                  reason === value
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    : 'border-border bg-card hover:bg-secondary',
                )}
              >
                {TARGET_REPORT_REASON_LABELS[value]}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="order-report-note">What happened? (optional)</Label>
            <Textarea id="order-report-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} className="min-h-20" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button onClick={() => void reportRider()} disabled={!reason || reporting}>
              {reporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Send report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={ratingOpen} onOpenChange={setRatingOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rate {order.rider?.name ?? 'your rider'}</DialogTitle>
            <DialogDescription>Your rating helps other clients trust this rider.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <StarInput value={stars} onChange={setStars} />
            <Textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Anything to add? (optional)" maxLength={1000} className="min-h-20" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRatingOpen(false)}>Cancel</Button>
            <Button onClick={() => void submitRating()} disabled={rating || stars < 1}>
              {rating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Send rating
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
