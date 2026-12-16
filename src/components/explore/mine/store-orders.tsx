import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { OrderStepTracker } from '@/components/rider-order/order-step-tracker'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { useOrderRoute, useRefreshAll, useStoreOrders } from '@/hooks/use-api'
import { DELIVERY_STEPS, DELIVERY_STEPS_COD, IN_FLIGHT_ORDER_STATUSES, etaLabel, formatPeso, isClosedOrder, secondsLeft } from '@/lib/rider-order'
import { api } from '@/services/api'
import type { MerchantOrderDTO, MerchantOrderStatus } from '@/types'

const STATUS_LABELS: Record<MerchantOrderStatus, string> = {
  PENDING_MERCHANT: 'Waiting for you',
  SEARCHING_RIDER: 'Finding a rider',
  PENDING_PAYMENT: 'Waiting for payment',
  PREPARING: 'Preparing',
  READY_FOR_PICKUP: 'Ready for pickup',
  PICKED_UP: 'Picked up',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
}

/** Ticks every second so the reply countdown stays honest. */
export function Countdown({ deadline, label = 'Reply within' }: { deadline: string | null; label?: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  const left = secondsLeft(deadline, now)
  if (!deadline) return null
  if (left <= 0) return <p className="text-xs font-semibold text-destructive">The reply window has closed.</p>
  return (
    <p className="text-xs font-semibold text-warning-ink">
      {label} {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </p>
  )
}

function OrderRow({ order, onChanged }: { order: MerchantOrderDTO; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [declineOpen, setDeclineOpen] = useState(false)
  const [reason, setReason] = useState('')
  const cod = order.paymentMethod === 'COD'
  const steps = cod ? DELIVERY_STEPS_COD : DELIVERY_STEPS
  const closed = isClosedOrder(order.status)
  const showMap = Boolean(order.rider) && IN_FLIGHT_ORDER_STATUSES.includes(order.status)
  const { data: route } = useOrderRoute(order.id, showMap)
  const eta = etaLabel('store', order.status, route?.etaMinutes)

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      setDeclineOpen(false)
      setReason('')
      await onChanged()
    } catch (cause) {
      toast.error('Could not update the order', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="space-y-2 rounded-2xl border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted-foreground">Order #{order.id}</p>
          <p className="font-semibold">{order.clientName || 'Customer'}</p>
          <p className="truncate text-xs text-muted-foreground">Deliver to {order.dropoffLabel ?? `${order.barangay}, ${order.city}`}</p>
        </div>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">{STATUS_LABELS[order.status]}</span>
      </div>

      <ul className="space-y-0.5 text-sm">
        {order.items.map((item) => (
          <li key={item.productId}>{item.quantity} × {item.productName}{item.notes ? <span className="text-xs text-muted-foreground"> · {item.notes}</span> : null}</li>
        ))}
      </ul>
      <div className="space-y-0.5 text-sm">
        <p className="flex justify-between"><span>Item subtotal</span><span>{formatPeso(order.itemSubtotal)}</span></p>
        {order.serviceFee > 0 ? (
          <p className="flex justify-between"><span>Service fee ({order.feePercent ?? 10}%)</span><span>{formatPeso(order.serviceFee)}</span></p>
        ) : null}
        <p className="flex justify-between"><span>Delivery fee</span><span>{formatPeso(order.deliveryFee)}</span></p>
        <p className="flex justify-between font-bold"><span>You receive from the customer</span><span>{formatPeso(order.totalPayable)}</span></p>
        {order.serviceFee > 0 ? (
          <p className="text-xs text-muted-foreground">
            Service fee ({order.feePercent ?? 10}%) {formatPeso(order.serviceFee)} — deducted from your GigCoins on delivery
          </p>
        ) : null}
      </div>
      {cod ? (
        <p className="rounded-xl bg-secondary px-3 py-2 text-xs font-semibold">COD · Rider pays you on pickup</p>
      ) : null}

      {!closed ? (
        <div className="rounded-xl border border-border p-3">
          <OrderStepTracker steps={steps} status={order.status} />
        </div>
      ) : null}

      {order.status === 'PENDING_MERCHANT' ? (
        <>
          <Countdown deadline={order.merchantDeadline} />
          <div className="flex gap-2">
            <Button className="flex-1 font-bold" disabled={busy} onClick={() => void run(() => api.merchantOrders.confirm(order.id), 'Order confirmed')}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}Confirm
            </Button>
            <Button className="flex-1" variant="outline" disabled={busy} onClick={() => setDeclineOpen(true)}>Reject</Button>
          </div>
        </>
      ) : null}

      {order.status === 'SEARCHING_RIDER' ? <p className="text-sm text-muted-foreground">Finding a rider. Do not prepare yet.</p> : null}
      {order.status === 'PENDING_PAYMENT' ? (
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            {order.paymentSubmittedAt ? 'Client says they paid you' : "Waiting for the client's payment"}
          </p>
          {order.referenceNumber ? <p className="text-xs text-muted-foreground">GCash ref {order.referenceNumber}</p> : null}
          {order.proofUrl ? (
            <img src={order.proofUrl} alt="Payment proof" className="w-full rounded-lg border border-border object-contain" />
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <Button
              className="h-10 font-bold"
              disabled={busy || !order.paymentSubmittedAt}
              onClick={() => void run(() => api.merchantOrders.confirmPayment(order.id), 'Payment confirmed')}
            >
              Payment received
            </Button>
            <Button
              variant="outline"
              className="h-10"
              disabled={busy || !order.paymentSubmittedAt}
              onClick={() => void run(() => api.merchantOrders.notReceived(order.id), 'Marked as not received')}
            >
              Not received
            </Button>
          </div>
        </div>
      ) : null}

      {order.status === 'PREPARING' ? (
        <div className="space-y-1">
          <p className="text-sm font-semibold">{cod ? 'Rider accepted — start preparing' : 'Payment received — start preparing'}</p>
          <Button className="w-full font-bold" disabled={busy} onClick={() => void run(() => api.merchantOrders.ready(order.id), 'Marked ready for pickup')}>
            Ready for pickup
          </Button>
        </div>
      ) : null}

      {order.status === 'READY_FOR_PICKUP' ? (
        <div className="space-y-2">
          {!cod && !order.riderFeePaidAt ? (
            <>
              <p className="rounded-xl bg-secondary px-3 py-2 text-sm font-semibold">
                Hand {formatPeso(order.deliveryFee)} to the rider
              </p>
              <Button
                className="h-10 w-full font-bold"
                disabled={busy}
                onClick={() => void run(() => api.merchantOrders.riderFeePaid(order.id), 'Delivery fee handed over')}
              >
                Handed to the rider
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Waiting for the rider to pick up.</p>
          )}
        </div>
      ) : null}
      {order.status === 'PICKED_UP' ? <p className="text-sm text-muted-foreground">On the way to the client.</p> : null}

      {showMap && order.rider ? (
        <RiderLiveMap
          pickup={{ lat: order.merchantLat, lng: order.merchantLng, label: order.merchantName }}
          dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }}
          rider={order.riderLocation}
          route={route}
          height={160}
        />
      ) : null}
      {showMap && eta ? <p className="text-sm font-semibold" role="status">{eta}</p> : null}

      {order.rider ? (
        <p className="text-xs text-muted-foreground">
          Rider: {order.rider.name}{order.rider.plateNumber ? ` · ${order.rider.plateNumber}` : ''}
        </p>
      ) : null}
      {closed && order.declineReason ? <p className="text-xs text-muted-foreground">{order.declineReason}</p> : null}

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject this order?</DialogTitle>
            <DialogDescription>The client has not paid anyone yet. Tell them why.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`reject-${order.id}`}>Reason</Label>
            <Textarea id={`reject-${order.id}`} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} className="min-h-20" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineOpen(false)}>Keep</Button>
            <Button variant="destructive" disabled={!reason.trim() || busy} onClick={() => void run(() => api.merchantOrders.reject(order.id, reason.trim()), 'Order rejected')}>Reject order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  )
}

export function StoreOrders() {
  const { data, isLoading, mutate } = useStoreOrders()
  const refreshAll = useRefreshAll()
  const orders = data?.content ?? []
  if (isLoading) return <div className="flex justify-center py-12" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>
  if (orders.length === 0) return <p className="py-12 text-center text-sm text-muted-foreground">No orders yet. New orders appear here for you to confirm.</p>
  return (
    <ul className="space-y-3">
      {orders.map((order) => <OrderRow key={order.id} order={order} onChanged={async () => { await mutate(); await refreshAll() }} />)}
    </ul>
  )
}
