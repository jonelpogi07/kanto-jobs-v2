import { useLayoutEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Loader2, MessageCircle, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Countdown } from '@/components/explore/mine/store-orders'
import { OrderStepTracker } from '@/components/rider-order/order-step-tracker'
import { PayStoreSheet } from '@/components/rider-order/pay-store-sheet'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { StarInput } from '@/components/rating'
import { useGoBack } from '@/hooks/use-go-back'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useMerchantOrder, useMyPartnerRider, useOrderRoute, useRefreshAll } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { TARGET_REPORT_REASONS, TARGET_REPORT_REASON_LABELS, type TargetReportReason } from '@/lib/legal'
import { deliverySteps, etaLabel, formatPeso, isClosedOrder, secondsLeft, type OrderViewer } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'

/** Status headline for the client. */
const CLIENT_STATUS_COPY: Record<string, string> = {
  PENDING_MERCHANT: 'Waiting for the store',
  SEARCHING_RIDER: 'Looking for a rider',
  PENDING_PAYMENT: 'Pay the store',
  PREPARING: 'Preparing your order',
  READY_FOR_PICKUP: 'Ready for rider pickup',
  PICKED_UP: 'Rider is on the way',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'The store declined your order',
  CANCELLED: 'Order cancelled',
  EXPIRED: 'Order expired',
}

/** The same states seen by the store. */
const STORE_STATUS_COPY: Record<string, string> = {
  PENDING_MERCHANT: 'Waiting for your reply',
  SEARCHING_RIDER: 'Finding a rider',
  PENDING_PAYMENT: 'Waiting for the client to pay you',
  PREPARING: 'Prepare the order',
  READY_FOR_PICKUP: 'Ready for rider pickup',
  PICKED_UP: 'Rider picked up the order',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'You declined the order',
  CANCELLED: 'Order cancelled',
  EXPIRED: 'Order expired',
}

/** The same states seen by the rider holding the order. */
const RIDER_STATUS_COPY: Record<string, string> = {
  PENDING_MERCHANT: 'Waiting for the store to confirm',
  SEARCHING_RIDER: 'Looking for a rider',
  PENDING_PAYMENT: 'Waiting for the client to pay the store',
  PREPARING: 'Store is preparing the order',
  READY_FOR_PICKUP: 'Ready for rider pickup',
  PICKED_UP: 'On the way to the client',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'The store declined the order',
  CANCELLED: 'Order cancelled',
  EXPIRED: 'Order expired',
}

const STATUS_COPY_BY_VIEWER: Record<OrderViewer, Record<string, string>> = {
  client: CLIENT_STATUS_COPY,
  store: STORE_STATUS_COPY,
  rider: RIDER_STATUS_COPY,
}

const IN_FLIGHT = ['SEARCHING_RIDER', 'PENDING_PAYMENT', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP']

/** Client order page: tracker, payment, map, chat, report, rating. */
export function RiderOrderPage({ title, backPath }: { title: string; backPath: string }) {
  const { id } = useParams()
  const orderId = Number(id)
  const goBack = useGoBack(backPath)
  const { user } = useAuth()
  const { data: order, isLoading, error, mutate } = useMerchantOrder(orderId)
  const { data: route } = useOrderRoute(orderId, Boolean(order?.rider) && IN_FLIGHT.includes(order?.status ?? ''))
  const { data: myRider } = useMyPartnerRider()
  // The app shell keeps the previous page's scroll; open each order at its top.
  useLayoutEffect(() => {
    document.querySelector('main')?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
  }, [orderId])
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

  useDocumentTitle(order ? `Order from ${order.merchantName}` : title)

  async function cancelOrder() {
    setCancelling(true)
    try {
      await api.merchantOrders.cancel(orderId)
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
      await api.merchantOrders.report(orderId, request)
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
      await api.merchantOrders.rate(orderId, request)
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

  const isRiderView = Boolean(order?.rider && myRider && order.rider.id === myRider.id && user?.id !== order.clientId)

  const header = (
    <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-2 pt-[env(safe-area-inset-top)] border-b border-border bg-background/95 px-4 backdrop-blur">
      <Button variant="ghost" size="sm" onClick={goBack} aria-label="Back"><ArrowLeft className="size-4" /></Button>
      <h1 className="min-w-0 truncate text-lg font-extrabold">{isRiderView ? 'Delivery' : title}</h1>
      {Number.isFinite(orderId) ? <span className="ml-auto shrink-0 text-xs font-bold text-muted-foreground">Order #{orderId}</span> : null}
    </header>
  )

  if (isLoading) return <div>{header}<div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div></div>
  if (error || !order) {
    return (
      <div>
        {header}
        <div className="p-6 text-center">
          <p className="font-semibold">Order not found</p>
          <Button className="mt-3" onClick={goBack}>Go back</Button>
        </div>
      </div>
    )
  }

  const isClient = user?.id === order.clientId
  const viewer: OrderViewer = isClient ? 'client' : isRiderView ? 'rider' : 'store'
  const statusCopy = STATUS_COPY_BY_VIEWER[viewer]
  const cod = order.paymentMethod === 'COD'
  const steps = deliverySteps(viewer, cod)
  const closed = isClosedOrder(order.status)
  const showMap = Boolean(order.rider) && IN_FLIGHT.includes(order.status)
  const eta = etaLabel(isClient ? 'client' : 'store', order.status, route?.etaMinutes)
  const canCancel = order.status === 'SEARCHING_RIDER'
    || (order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt)
    || order.status === 'PENDING_MERCHANT'
  const awaitingProof = order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt && order.notReceivedCount > 0
  const paymentLeft = secondsLeft(order.paymentDeadline, new Date())
  const pickup = { lat: order.merchantLat, lng: order.merchantLng, label: order.merchantName }

  return (
    <div className="bg-background">
      {header}
      <main className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-10">
        <section className={cn('rounded-2xl border p-4', closed ? 'border-destructive/30 bg-destructive/5' : 'border-primary/30 bg-primary/5')} aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {order.merchantName}
          </p>
          <p className="mt-1 text-xl font-extrabold">{statusCopy[order.status] ?? order.status}</p>
          {order.status === 'PENDING_MERCHANT' && isClient ? <Countdown deadline={order.merchantDeadline} label="The store replies within" /> : null}
          {order.status === 'SEARCHING_RIDER' && isClient ? <p className="mt-1 text-sm text-muted-foreground">Nearby riders see your order now.</p> : null}
          {order.status === 'PENDING_PAYMENT' ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {viewer === 'client'
                ? (order.paymentSubmittedAt ? 'Your proof is with the store.' : `Pay the store within ${Math.floor(paymentLeft / 60)} min, or your rider is released.`)
                : viewer === 'store'
                  ? (order.paymentSubmittedAt ? 'The client says they paid you. Check your GCash and confirm.' : `Waiting for the client to pay you. ${Math.floor(paymentLeft / 60)} min left.`)
                  : (order.paymentSubmittedAt ? 'Client sent proof — waiting for the store to confirm.' : 'Waiting for the client to pay the store.')}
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
            The store did not receive your payment. Send proof once more.
          </p>
        ) : null}

        {isClient && order.status === 'PENDING_PAYMENT' && !cod && !order.paymentSubmittedAt ? (
          <Button className="h-11 w-full font-bold" onClick={() => setPaying(true)}>
            Pay the store
          </Button>
        ) : null}

        {isRiderView && !cod && order.status === 'READY_FOR_PICKUP' && !order.riderFeePaidAt ? (
          <p role="status" className="rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
            Collect {formatPeso(order.deliveryFee)} from the store before you leave.
          </p>
        ) : null}

        {showMap && order.rider ? (
          <RiderLiveMap pickup={pickup} dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }} rider={order.riderLocation} route={route} />
        ) : null}

        {showMap && eta ? (
          <p className="text-sm font-semibold" role="status">{eta}</p>
        ) : null}

        <section className="rounded-2xl bg-secondary p-4" aria-label="Order details">
          <ul className="space-y-1 text-sm">
            {order.items.map((item) => (
              <li key={item.productId} className="flex justify-between gap-2">
                <span>{item.quantity} × {item.productName}</span>
                <span>{formatPeso(item.quantity * item.unitPrice)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
            <p className="flex justify-between">
              <span>Item subtotal</span>
              <span>{formatPeso(order.itemSubtotal)}</span>
            </p>
            {order.serviceFee > 0 ? (
              <p className="flex justify-between">
                <span>Service fee ({order.feePercent ?? 10}%)</span>
                <span>{formatPeso(order.serviceFee)}</span>
              </p>
            ) : null}
            <p className="flex justify-between">
              <span>{isRiderView ? 'Runner fee' : 'Delivery fee'}{order.distanceEstimated ? ' (estimated)' : ''}</span>
              <span>{formatPeso(order.deliveryFee)}</span>
            </p>
            <p className="flex justify-between font-bold">
              <span>{cod ? (isRiderView ? 'Collect from the client' : 'Pay at the door') : isRiderView ? 'Collect the delivery fee from the store' : 'Total payable to the store'}</span>
              <span>{formatPeso(cod || !isRiderView ? order.totalPayable : order.deliveryFee)}</span>
            </p>
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>{cod ? 'Cash on delivery' : isRiderView ? 'The store keeps the item money' : 'GCash to the store'}</span>
              {order.referenceNumber ? <span>GCash ref no. {order.referenceNumber}</span> : null}
            </p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Deliver to {order.dropoffLabel ?? `${order.barangay}, ${order.city}`} · {order.distanceKm.toFixed(1)} km
          </p>
          {isRiderView ? (
            <p className="mt-2 text-sm">Client: <strong>{order.clientName}</strong></p>
          ) : order.rider ? (
            <p className="mt-2 text-sm">
              Rider: <strong>{order.rider.name}</strong>
              {order.rider.plateNumber ? <span className="text-muted-foreground"> · Plate {order.rider.plateNumber}</span> : null}
            </p>
          ) : null}
        </section>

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
            {order.status === 'DELIVERED' && !rated && !order.riderRated ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setRatingOpen(true)}>
                <Star aria-hidden="true" />
                Rate your rider
              </Button>
            ) : null}
          </div>
        ) : null}
      </main>

      {paying ? <PayStoreSheet order={order} onClose={() => setPaying(false)} onPaid={() => void mutate()} /> : null}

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
