import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Loader2, MessageCircle, Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { OrderStepTracker } from '@/components/rider-order/order-step-tracker'
import { PayRiderSheet } from '@/components/rider-order/pay-rider-sheet'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { StarInput } from '@/components/rating'
import { useGoBack } from '@/hooks/use-go-back'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { usePabiliOrder, useRefreshAll } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { PABILI_STEPS, PABILI_STEPS_COD, formatPeso, secondsLeft } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { PabiliOrderStatus } from '@/types'

const ACTIVE_STATUSES: PabiliOrderStatus[] = ['SEARCHING_RIDER', 'PENDING_PAYMENT', 'BUYING', 'DELIVERING']

const STATUS_COPY: Record<PabiliOrderStatus, string> = {
  SEARCHING_RIDER: 'Looking for a rider',
  PENDING_PAYMENT: 'Pay your rider',
  BUYING: 'Your rider is buying',
  DELIVERING: 'On the way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Pabili cancelled',
  EXPIRED: 'Pabili expired',
}

export function PabiliOrderPage() {
  const { id } = useParams()
  const orderId = Number(id)
  const navigate = useNavigate()
  const goBack = useGoBack('/explore?tab=tricycle')
  const { user } = useAuth()
  const { data: order, isLoading, error, mutate } = usePabiliOrder(orderId)
  const refreshAll = useRefreshAll()
  const [paying, setPaying] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reporting, setReporting] = useState(false)
  const [ratingOpen, setRatingOpen] = useState(false)
  const [stars, setStars] = useState(0)
  const [comment, setComment] = useState('')
  const [rating, setRating] = useState(false)
  useDocumentTitle('Your Pabili')

  async function cancelOrder() {
    setCancelling(true)
    try {
      await api.pabiliOrders.cancel(orderId)
      toast.success('Pabili cancelled')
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
    if (!reason.trim()) return
    setReporting(true)
    try {
      await api.pabiliOrders.report(orderId, reason.trim())
      toast.success('Report sent to admin')
      setReportOpen(false)
      setReason('')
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
      await api.pabiliOrders.rate(orderId, { rating: stars, comment: comment.trim() })
      toast.success('Thanks for rating your rider')
      setRatingOpen(false)
      await refreshAll()
    } catch (cause) {
      toast.error('Could not send your rating', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setRating(false)
    }
  }

  const header = (
    <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-2 pt-[env(safe-area-inset-top)] border-b border-border bg-background/95 px-4 backdrop-blur">
      <Button variant="ghost" size="sm" onClick={goBack} aria-label="Back"><ArrowLeft className="size-4" /></Button>
      <h1 className="truncate text-lg font-extrabold">Your Pabili</h1>
    </header>
  )

  if (isLoading) return <div className="min-h-dvh">{header}<div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div></div>
  if (error || !order) {
    return (
      <div className="min-h-dvh">
        {header}
        <div className="p-6 text-center">
          <p className="font-semibold">Pabili not found</p>
          <Button className="mt-3" onClick={() => navigate('/explore?tab=tricycle')}>Back to Tricycle</Button>
        </div>
      </div>
    )
  }

  const isClient = user?.id === order.clientId
  const cod = order.paymentMethod === 'COD'
  const steps = cod ? PABILI_STEPS_COD : PABILI_STEPS
  const closed = order.status === 'CANCELLED' || order.status === 'EXPIRED'
  const showMap = Boolean(order.rider) && ACTIVE_STATUSES.includes(order.status)
  const canCancel = order.status === 'SEARCHING_RIDER' ||
    (order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt)
  const awaitingProof = order.status === 'PENDING_PAYMENT' && !order.paymentSubmittedAt && order.notReceivedCount > 0
  const paymentLeft = secondsLeft(order.paymentDeadline, new Date())

  return (
    <div className="min-h-dvh bg-background">
      {header}
      <main className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-10">
        <section className={cn('rounded-2xl border p-4', closed ? 'border-destructive/30 bg-destructive/5' : 'border-primary/30 bg-primary/5')} aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pabili</p>
          <p className="mt-1 text-xl font-extrabold">{STATUS_COPY[order.status]}</p>
          {order.status === 'PENDING_PAYMENT' ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {order.paymentSubmittedAt ? 'Your proof is with your rider.' : `Pay within ${Math.floor(paymentLeft / 60)} min, or your rider is released.`}
            </p>
          ) : null}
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

        {isClient && order.status === 'PENDING_PAYMENT' && !cod ? (
          <Button className="h-11 w-full font-bold" onClick={() => setPaying(true)}>
            {order.paymentSubmittedAt ? 'Send new proof' : 'Pay your rider'}
          </Button>
        ) : null}

        {showMap && order.rider ? (
          <RiderLiveMap
            pickup={{ lat: order.pickupLat, lng: order.pickupLng, label: order.pickupLabel }}
            dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }}
            rider={order.riderLocation}
          />
        ) : null}

        <section className="rounded-2xl bg-secondary p-4" aria-label="Pabili details">
          <ul className="space-y-1 text-sm">
            {order.items.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
            <p className="flex justify-between"><span>Item budget</span><span>{formatPeso(order.estimatedBudget)}</span></p>
            <p className="flex justify-between">
              <span>Delivery fee{order.distanceEstimated ? ' (estimated)' : ''}</span>
              <span>{formatPeso(order.deliveryFee)}</span>
            </p>
            <p className="flex justify-between font-bold"><span>Total payable to rider</span><span>{formatPeso(order.totalPayable)}</span></p>
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>{cod ? 'Cash on delivery' : 'GCash to your rider'}</span>
              {order.referenceNumber ? <span>Ref {order.referenceNumber}</span> : null}
            </p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Buy from {order.pickupLabel ?? 'the store'} · bring to {order.dropoffLabel ?? `${order.barangay}, ${order.city}`}
          </p>
        </section>

        {order.actualItemTotal != null ? (
          <section className="rounded-2xl border border-border bg-card p-4" aria-label="Receipt">
            <h2 className="text-sm font-bold">Receipt from your rider</h2>
            {order.receiptUrl ? (
              <img src={order.receiptUrl} alt="Store receipt" className="mt-2 w-full rounded-xl border border-border object-contain" />
            ) : null}
            <p className="mt-2 flex justify-between text-sm"><span>Actual items</span><span>{formatPeso(order.actualItemTotal)}</span></p>
            {order.changeDue != null && order.changeDue > 0 ? (
              <p className="flex justify-between text-sm font-bold text-success-ink"><span>Change due</span><span>{formatPeso(order.changeDue)}</span></p>
            ) : null}
            {order.extraDue != null && order.extraDue > 0 ? (
              <p className="flex justify-between text-sm font-bold text-warning-ink"><span>Extra due</span><span>{formatPeso(order.extraDue)}</span></p>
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
                Cancel Pabili
              </Button>
            ) : null}
            {order.canReportRider && order.rider ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setReportOpen(true)}>
                Report rider
              </Button>
            ) : null}
            {order.status === 'DELIVERED' ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setRatingOpen(true)}>
                <Star aria-hidden="true" />
                Rate your rider
              </Button>
            ) : null}
          </div>
        ) : null}
      </main>

      {paying ? (
        <PayRiderSheet order={order} kind="PABILI" onClose={() => setPaying(false)} onPaid={() => void mutate()} />
      ) : null}

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this Pabili?"
        description="You have not paid anyone yet, so nothing is charged."
        confirmLabel="Cancel Pabili"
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pabili-report-reason">What happened?</Label>
            <Textarea id="pabili-report-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} className="min-h-24" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button onClick={() => void reportRider()} disabled={!reason.trim() || reporting}>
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
