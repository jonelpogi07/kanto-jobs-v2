import { useState } from 'react'
import { Loader2, MessageCircle, Navigation } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { RiderLiveMap } from '@/components/rider-order/rider-live-map'
import { useMerchantOrder, useOrderRoute } from '@/hooks/use-api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { IN_FLIGHT_ORDER_STATUSES, deliverySteps, formatPeso, stepIndex } from '@/lib/rider-order'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { MerchantOrderDTO, RiderJobDTO } from '@/types'

/** The order a rider is holding, with the step actions for its status. */
export function RiderActiveOrder({ job, onChanged }: { job: RiderJobDTO; onChanged: () => Promise<unknown> }) {
  const { data: order, mutate: mutateOrder } = useMerchantOrder(job.id)
  const { data: route } = useOrderRoute(job.id, Boolean(order?.rider) && IN_FLIGHT_ORDER_STATUSES.includes(order?.status ?? ''))
  const [busy, setBusy] = useState(false)
  const [confirmDrop, setConfirmDrop] = useState(false)

  async function run(action: () => Promise<MerchantOrderDTO>, success: string) {
    setBusy(true)
    try {
      // Show the new status at once; waiting for the next poll left the old button tappable.
      await mutateOrder(await action(), { revalidate: false })
      toast.success(success)
      await onChanged()
    } catch (cause) {
      toast.error('Could not update the order', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  if (!order) {
    return <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin" aria-hidden="true" /></div>
  }

  const status = order.status
  const cod = order.paymentMethod === 'COD'
  const riderSteps = deliverySteps('rider', cod)
  const statusLabel = riderSteps[stepIndex(riderSteps, status)]?.label ?? status.replaceAll('_', ' ').toLowerCase()
  // Free deep links: open the installed Google Maps / Waze app (or their website), no API key.
  const toClient = status === 'PICKED_UP'
  const client = `${order.dropoffLat},${order.dropoffLng}`
  const store = `${order.merchantLat},${order.merchantLng}`
  // Google starts from the rider's current location (no origin) and stops at the store first; Waze takes one destination only.
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${client}${toClient ? '' : `&waypoints=${store}`}&travelmode=driving`
  const wazeUrl = `https://waze.com/ul?ll=${toClient ? client : store}&navigate=yes`

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3" aria-label="Active order">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Delivery · Order #{order.id}</p>
          <p className="truncate font-semibold">{order.dropoffLabel ?? `${order.barangay}, ${order.city}`}</p>
          <p className="truncate text-xs text-muted-foreground">
            {order.rider ? `${cod ? 'COD' : 'Paid to store'} · ${formatPeso(order.totalPayable)}` : order.status}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">{statusLabel}</span>
      </div>

      <RiderLiveMap
        pickup={{ lat: order.merchantLat, lng: order.merchantLng, label: order.merchantName }}
        dropoff={{ lat: order.dropoffLat, lng: order.dropoffLng, label: order.dropoffLabel }}
        rider={order.riderLocation}
        route={route}
        height={160}
      />

      {status === 'PENDING_PAYMENT' ? (
        <div className="flex flex-col gap-2 rounded-xl bg-secondary p-3">
          <p className="text-sm font-semibold">
            {order.paymentSubmittedAt
              ? 'Client paid the store — waiting for the store to confirm'
              : 'Waiting for the client to pay the store'}
          </p>
          {!order.paymentSubmittedAt ? (
            <Button variant="ghost" className="h-9 text-destructive" disabled={busy} onClick={() => setConfirmDrop(true)}>
              Drop order
            </Button>
          ) : null}
        </div>
      ) : null}

      {status === 'READY_FOR_PICKUP' ? (
        <div className="flex flex-col gap-2">
          {cod ? null : (
            <p className="rounded-xl bg-secondary px-3 py-2 text-sm font-semibold">
              {order.riderFeePaidAt
                ? `Delivery fee received · ${formatPeso(order.deliveryFee)}`
                : `Collect ${formatPeso(order.deliveryFee)} from the store`}
            </p>
          )}
          <Button
            className="h-10 w-full font-bold"
            disabled={busy || (!cod && !order.riderFeePaidAt && !order.riderFeeReportedAt)}
            onClick={() => void run(() => api.merchantOrders.pickedUp(job.id), 'Marked as picked up')}
          >
            Picked up
          </Button>
          {!cod && !order.riderFeePaidAt && !order.riderFeeReportedAt ? (
            <Button
              variant="outline"
              className="h-10"
              disabled={busy}
              onClick={() => void run(() => api.merchantOrders.riderFeeReport(job.id), 'Reported to admin')}
            >
              Store did not pay
            </Button>
          ) : null}
        </div>
      ) : null}

      {status === 'PICKED_UP' ? (
        <Button
          className="h-10 w-full font-bold"
          disabled={busy}
          onClick={() => void run(() => api.merchantOrders.delivered(job.id), 'Order delivered')}
        >
          {cod ? `Delivered · Collect ${formatPeso(order.totalPayable)}` : 'Delivered'}
        </Button>
      ) : null}

      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-muted-foreground">
          <Navigation className="mr-1 inline size-3" aria-hidden="true" />
          {toClient ? 'Navigate to the client' : 'Google Maps: you → store → client · Waze: you → store'}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a href={googleUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 font-bold')}>
            Google Maps
          </a>
          <a href={wazeUrl} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 font-bold')}>
            Waze
          </a>
        </div>
      </div>

      {order.chatThreadId ? (
        <Link to={`/messages/${order.chatThreadId}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 font-bold')}>
          <MessageCircle aria-hidden="true" />
          Message your client
        </Link>
      ) : null}

      <Link to={`/orders/${job.id}`} className="text-center text-xs font-semibold text-[var(--accent-ink)]">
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
          await run(() => api.merchantOrders.drop(job.id), 'Order dropped')
        }}
      />
    </section>
  )
}
