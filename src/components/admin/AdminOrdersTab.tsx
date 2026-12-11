import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/services/api'
import { useAdminMerchantOrders } from '@/hooks/use-admin-api'
import { EmptyState, Loading, Pagination, StatusPill } from '@/components/admin/admin-shared'
import { formatPeso, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { AdminMerchantOrderQueue, MerchantOrderDTO, MerchantOrderStatus } from '@/types'

type View = 'payments' | 'refunds' | 'payouts' | 'decisions'
// Short labels: four fit one row on a phone. `hint` says what the admin owes in that queue.
const VIEWS: { value: View; label: string; hint: string; emptyTitle: string; emptyBody: string; amountLabel: string }[] = [
  { value: 'payments', label: 'Payments', hint: 'Check each proof of payment, then confirm or reject.', emptyTitle: 'No payments to confirm', emptyBody: 'New orders waiting on a proof of payment show up here.', amountLabel: 'Paid' },
  { value: 'refunds', label: 'Refunds', hint: 'Send the money back to the client, then log the GCash reference.', emptyTitle: 'No refunds to send', emptyBody: 'Cancelled orders that owe the client money show up here.', amountLabel: 'Refund' },
  { value: 'payouts', label: 'Payouts', hint: 'Pay the store, then log the GCash reference.', emptyTitle: 'No payouts to send', emptyBody: 'Delivered orders waiting to pay the store show up here.', amountLabel: 'Payout' },
  { value: 'decisions', label: 'Decisions', hint: 'These orders fell through. Choose who gets the money.', emptyTitle: 'Nothing needs a decision', emptyBody: 'Cancelled or expired orders without a refund call show up here.', amountLabel: 'Items' },
]

const STATUS_LABELS: Record<MerchantOrderStatus, string> = {
  PENDING_PAYMENT: 'Awaiting payment',
  AWAITING_MERCHANT: 'Awaiting store',
  FINDING_RIDER: 'Finding rider',
  RIDER_ACCEPTED: 'Rider accepted',
  PREPARING: 'Preparing',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
}
function statusTone(status: MerchantOrderStatus): 'gray' | 'green' | 'blue' | 'amber' | 'red' {
  if (status === 'CANCELLED' || status === 'EXPIRED') return 'red'
  if (status === 'DELIVERED') return 'green'
  if (status === 'PENDING_PAYMENT') return 'amber'
  return 'blue'
}

function OrderCard({ o, view, amountLabel, onDone }: { o: MerchantOrderDTO; view: View; amountLabel: string; onDone: () => void }) {
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try {
      await action()
      toast.success(ok)
      onDone()
    } catch (cause) {
      toast.error('Could not update the order', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }
  const ids = api.admin.merchantOrders

  return (
    <li className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{o.merchantName}</p>
          <p className="truncate text-xs text-muted-foreground">Order #{o.id} · {o.clientName} · {timeAgo(o.createdAt)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{amountLabel}</p>
          <p className="text-lg leading-tight font-extrabold tabular-nums">{formatPeso(o.itemSubtotal)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-4 text-xs">
        <StatusPill label={STATUS_LABELS[o.status]} tone={statusTone(o.status)} />
        <span className="text-muted-foreground">Ref <span className="font-semibold text-foreground">{o.referenceNumber}</span></span>
        {o.proofUrl ? <a href={o.proofUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">View proof</a> : null}
      </div>
      {o.declineReason || o.adminNote ? (
        <p className="mx-4 mb-4 rounded-xl bg-secondary px-3 py-2 text-xs text-muted-foreground">{o.declineReason ?? o.adminNote}</p>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-border/70 bg-secondary/40 p-4">
        {view === 'refunds' ? (
          <p className="text-sm">Send <span className="font-semibold">{formatPeso(o.itemSubtotal)}</span> to client GCash <span className="font-semibold tabular-nums">{o.clientGcashNumber ?? '—'}</span></p>
        ) : null}
        {view === 'payouts' ? (
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm">
              Send <span className="font-semibold">{formatPeso(o.itemSubtotal)}</span> to <span className="font-semibold">{o.merchantGcashAccountName ?? '—'}</span>
              <span className="block tabular-nums text-muted-foreground">{o.merchantGcashMobileNumber ?? '—'}</span>
            </p>
            {o.merchantGcashQrUrl ? <a href={o.merchantGcashQrUrl} target="_blank" rel="noopener noreferrer" className="shrink-0"><img src={o.merchantGcashQrUrl} alt="Merchant GCash QR" className="size-20 rounded-lg border bg-card" /></a> : null}
          </div>
        ) : null}

        {view === 'payments' ? (
          <>
            <Input aria-label="Reject note" placeholder="Reject note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={busy} onClick={() => run(() => ids.confirmPayment(o.id), 'Payment confirmed')}>Confirm</Button>
              <Button variant="destructive" disabled={busy} onClick={() => run(() => ids.rejectPayment(o.id, note || undefined), 'Payment rejected')}>Reject</Button>
            </div>
          </>
        ) : null}
        {view === 'refunds' || view === 'payouts' ? (
          <>
            <Input aria-label="GCash reference" placeholder="GCash reference" value={reference} onChange={(e) => setReference(e.target.value)} />
            <Button disabled={busy || !reference.trim()}
              onClick={() => run(() => (view === 'refunds' ? ids.refunded(o.id, reference.trim()) : ids.paidOut(o.id, reference.trim())), view === 'refunds' ? 'Marked refunded' : 'Marked paid')}>
              {view === 'refunds' ? 'Mark refunded' : 'Mark paid'}
            </Button>
          </>
        ) : null}
        {view === 'decisions' ? (
          <div className={cn('grid gap-2', o.preparedBeforeRiderQuit ? 'grid-cols-2' : 'grid-cols-1')}>
            <Button disabled={busy} onClick={() => run(() => ids.refundOwed(o.id), 'Refund queued')}>Refund client</Button>
            {o.preparedBeforeRiderQuit ? (
              <Button variant="outline" disabled={busy} onClick={() => run(() => ids.payoutDue(o.id), 'Payout queued')}>Pay store</Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}

export function AdminOrdersTab() {
  const [view, setView] = useState<View>('payments')
  const [page, setPage] = useState(0)
  // Ruling: "decisions" has no backend queue; filter the "all" queue client-side (cancelled/expired, no refund state yet).
  const queue: AdminMerchantOrderQueue = view === 'decisions' ? 'all' : view
  const { data, mutate, isLoading } = useAdminMerchantOrders(queue, page)
  const rows = (data?.content ?? []).filter((o) =>
    view !== 'decisions' || ((o.status === 'CANCELLED' || o.status === 'EXPIRED') && o.refundStatus === 'NONE'))
  const current = VIEWS.find((v) => v.value === view)!

  return (
    <div className="flex flex-col gap-4 p-4">
      <div role="tablist" aria-label="Order queues" className="grid grid-cols-4 gap-1 rounded-full bg-secondary p-1">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            type="button"
            role="tab"
            aria-selected={view === v.value}
            onClick={() => { setView(v.value); setPage(0) }}
            className={cn(
              'h-9 rounded-full text-xs font-semibold transition-colors motion-reduce:transition-none',
              view === v.value ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {v.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{current.hint}</p>

      {isLoading && !data ? <Loading /> : null}
      {!isLoading && rows.length === 0 ? <div className="-mx-4 -mt-4"><EmptyState title={current.emptyTitle} body={current.emptyBody} /></div> : null}
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {rows.map((o) => <OrderCard key={`${view}-${o.id}`} o={o} view={view} amountLabel={current.amountLabel} onDone={() => void mutate()} />)}
        </ul>
      ) : null}
      {data ? <div className="-mx-4"><Pagination page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPageChange={setPage} /></div> : null}
    </div>
  )
}
