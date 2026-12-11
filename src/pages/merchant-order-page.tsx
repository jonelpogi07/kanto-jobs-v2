import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useGoBack } from '@/hooks/use-go-back'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useMerchantOrder, useRefreshAll } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { clientStatusCopy, countdownLabel, refundLine } from '@/lib/merchant-order'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'

const CANCELLABLE = ['PENDING_PAYMENT', 'AWAITING_MERCHANT', 'FINDING_RIDER']

export function MerchantOrderPage() {
  const { id } = useParams()
  const orderId = Number(id)
  const navigate = useNavigate()
  const goBack = useGoBack('/explore?tab=merchant&pill=mine')
  const { user } = useAuth()
  const { data: order, isLoading, error, mutate } = useMerchantOrder(orderId)
  const refreshAll = useRefreshAll()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reporting, setReporting] = useState(false)
  useDocumentTitle(order ? `Order from ${order.merchantName}` : 'Order')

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

  async function reportStore() {
    if (!reason.trim()) return
    setReporting(true)
    try {
      await api.merchantOrders.report(orderId, reason.trim())
      toast.success('Report sent to admin')
      setReportOpen(false)
      setReason('')
    } catch (cause) {
      toast.error('Could not send report', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setReporting(false)
    }
  }

  const header = (
    <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-2 pt-[env(safe-area-inset-top)] border-b border-border bg-background/95 px-4 backdrop-blur">
      <Button variant="ghost" size="sm" onClick={goBack} aria-label="Back"><ArrowLeft className="size-4" /></Button>
      <h1 className="truncate text-lg font-extrabold">Your order</h1>
    </header>
  )

  if (isLoading) return <div className="min-h-dvh">{header}<div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div></div>
  if (error || !order) {
    return (
      <div className="min-h-dvh">
        {header}
        <div className="p-6 text-center">
          <p className="font-semibold">Order not found</p>
          <Button className="mt-3" onClick={() => navigate('/explore?tab=merchant&pill=mine')}>Back to my orders</Button>
        </div>
      </div>
    )
  }

  const isClient = user?.id === order.clientId
  const countdown = order.status === 'AWAITING_MERCHANT' ? countdownLabel(order.merchantDeadline)
    : order.status === 'FINDING_RIDER' ? countdownLabel(order.riderDeadline) : null
  const refund = refundLine(order)
  const note = order.declineReason ?? order.adminNote
  const closed = order.status === 'CANCELLED' || order.status === 'EXPIRED'

  return (
    <div className="min-h-dvh bg-background">
      {header}
      <main className="mx-auto w-full max-w-2xl space-y-4 p-4 pb-10">
        <section className={cn('rounded-2xl border p-4', closed ? 'border-destructive/30 bg-destructive/5' : 'border-primary/30 bg-primary/5')} aria-live="polite">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{order.merchantName}</p>
          <p className="mt-1 text-xl font-extrabold">{clientStatusCopy(order)}</p>
          {countdown ? <p className="mt-1 text-sm text-muted-foreground">{order.status === 'FINDING_RIDER' ? 'Rider needed within ' : 'Store has '}{countdown}</p> : null}
          {order.status === 'FINDING_RIDER' && order.gigId ? (
            <Link to={`/jobs/${order.gigId}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>See the delivery gig</Link>
          ) : null}
          {['RIDER_ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'].includes(order.status) && order.gigId ? (
            <Link to={`/jobs/${order.gigId}`} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3')}>Open delivery gig & chat</Link>
          ) : null}
          {order.preparedBeforeRiderQuit && order.status === 'FINDING_RIDER' ? <p className="mt-2 text-sm">Your rider cancelled. We're finding a new one.</p> : null}
          {closed && note ? <p className="mt-2 text-sm">{note}</p> : null}
          {refund ? <p className="mt-2 text-sm font-semibold">{refund}</p> : null}
        </section>

        <section className="rounded-2xl bg-secondary p-4" aria-label="Order details">
          <ul className="space-y-1 text-sm">
            {order.items.map((item) => (
              <li key={item.productId} className="flex justify-between gap-2">
                <span>{item.quantity} × {item.productName}</span>
                <span>₱{(item.quantity * item.unitPrice).toFixed(2)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-border pt-2 text-sm">
            <p className="flex justify-between font-bold"><span>Paid to app (items)</span><span>₱{order.itemSubtotal.toFixed(2)}</span></p>
            <p className="flex justify-between"><span>Runner fee offered</span><span>₱{order.riderFee.toFixed(2)}</span></p>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Deliver to {order.dropoffLabel ?? `${order.barangay}, ${order.city}`} · GCash ref {order.referenceNumber}</p>
        </section>

        {isClient ? (
          <div className="flex flex-col gap-2">
            {CANCELLABLE.includes(order.status) ? (
              <Button variant="destructive" className="h-11 font-semibold" onClick={() => setConfirmCancel(true)} disabled={cancelling}>Cancel order</Button>
            ) : ['RIDER_ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'].includes(order.status) ? (
              <p className="text-xs text-muted-foreground">A rider is hired, so the order can't be cancelled in the app. Contact admin if something is wrong.</p>
            ) : null}
            {order.status !== 'PENDING_PAYMENT' && order.status !== 'CANCELLED' ? (
              <Button variant="outline" className="h-11 font-semibold" onClick={() => setReportOpen(true)}>Report store</Button>
            ) : null}
          </div>
        ) : null}
      </main>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel this order?"
        description={order.status === 'PENDING_PAYMENT' ? 'Your payment has not been confirmed yet.' : 'Your payment will be refunded to your GCash number.'}
        confirmLabel="Cancel order"
        intent="destructive"
        loading={cancelling}
        onConfirm={cancelOrder}
      />
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Report {order.merchantName}</DialogTitle>
            <DialogDescription>Tell admin what went wrong. They can suspend the store.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="order-report-reason">What happened?</Label>
            <Textarea id="order-report-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} className="min-h-24" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button onClick={() => void reportStore()} disabled={!reason.trim() || reporting}>
              {reporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Send report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
