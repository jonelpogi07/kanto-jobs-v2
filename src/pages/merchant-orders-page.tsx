import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PageHeader } from '@/components/layout/app-shell'
import { useRefreshAll, useStoreMerchantOrders } from '@/hooks/use-api'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { ORDER_STATUS_LABELS, countdownLabel, payoutLine } from '@/lib/merchant-order'
import { api } from '@/services/api'
import type { MerchantOrderDTO } from '@/types'

function OrderRow({ order, onChanged }: { order: MerchantOrderDTO; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [declineOpen, setDeclineOpen] = useState(false)
  const [reason, setReason] = useState('')
  const payout = payoutLine(order)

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
          <p className="font-semibold">{order.clientName || 'Customer'}</p>
          <p className="truncate text-xs text-muted-foreground">Deliver to {order.dropoffLabel ?? `${order.barangay}, ${order.city}`}</p>
        </div>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">{ORDER_STATUS_LABELS[order.status]}</span>
      </div>
      <ul className="space-y-0.5 text-sm">
        {order.items.map((item) => (
          <li key={item.productId}>{item.quantity} × {item.productName}{item.notes ? <span className="text-xs text-muted-foreground"> · {item.notes}</span> : null}</li>
        ))}
      </ul>
      <p className="text-sm font-bold">Items ₱{order.itemSubtotal.toFixed(2)}</p>
      {order.status === 'AWAITING_MERCHANT' ? (
        <>
          <p className="text-xs font-semibold text-warning-ink">Reply within {countdownLabel(order.merchantDeadline)}</p>
          <div className="flex gap-2">
            <Button className="flex-1 font-bold" disabled={busy} onClick={() => void run(() => api.merchantOrders.accept(order.id), 'Order accepted')}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}Accept
            </Button>
            <Button className="flex-1" variant="outline" disabled={busy} onClick={() => setDeclineOpen(true)}>Decline</Button>
          </div>
        </>
      ) : null}
      {order.status === 'FINDING_RIDER' ? <p className="text-sm text-muted-foreground">Finding a rider. Don't prepare yet.</p> : null}
      {order.status === 'RIDER_ACCEPTED' ? (
        <div className="space-y-1">
          <p className="text-sm font-semibold">Rider on the way</p>
          <Button className="w-full font-bold" disabled={busy} onClick={() => void run(() => api.merchantOrders.preparing(order.id), 'Marked as preparing')}>
            Preparing
          </Button>
          <p className="text-xs text-muted-foreground">Tap when the rider is at your store</p>
        </div>
      ) : null}
      {order.status === 'CANCELLED' || order.status === 'EXPIRED' ? <p className="text-xs text-muted-foreground">{order.declineReason ?? order.adminNote ?? ''}</p> : null}
      {payout ? <p className="text-xs font-semibold text-[var(--accent-ink)]">{payout}</p> : null}

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Decline this order?</DialogTitle>
            <DialogDescription>The customer is refunded. Tell them why.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`decline-${order.id}`}>Reason</Label>
            <Textarea id={`decline-${order.id}`} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} className="min-h-20" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineOpen(false)}>Keep</Button>
            <Button variant="destructive" disabled={!reason.trim() || busy} onClick={() => void run(() => api.merchantOrders.decline(order.id, reason.trim()), 'Order declined')}>Decline order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  )
}

export function MerchantOrdersPage() {
  useDocumentTitle('Store orders')
  const { data, isLoading, mutate } = useStoreMerchantOrders()
  const refreshAll = useRefreshAll()
  const orders = data?.content ?? []
  return (
    <>
      <PageHeader title="Store orders" action={<Link to="/merchant-dashboard" className="text-xs font-semibold text-[var(--accent-ink)]">Dashboard</Link>} />
      <main className="flex-1 px-4 py-4">
        {isLoading ? (
          <div className="flex justify-center py-12" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>
        ) : orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No orders yet. Paid orders appear here for you to accept.</p>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => <OrderRow key={order.id} order={order} onChanged={async () => { await mutate(); await refreshAll() }} />)}
          </ul>
        )}
      </main>
    </>
  )
}
