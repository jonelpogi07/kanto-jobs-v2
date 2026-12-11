import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/services/api'
import { useAdminMerchantOrders } from '@/hooks/use-admin-api'
import { Pagination, StatusPill } from '@/components/admin/admin-shared'
import { formatPeso } from '@/lib/format'
import type { AdminMerchantOrderQueue, MerchantOrderDTO } from '@/types'

type View = 'payments' | 'refunds' | 'payouts' | 'decisions'
const VIEWS: { value: View; label: string }[] = [
  { value: 'payments', label: 'Payments to confirm' },
  { value: 'refunds', label: 'Refunds to send' },
  { value: 'payouts', label: 'Payouts to send' },
  { value: 'decisions', label: 'Needs a decision' },
]

function OrderCard({ o, view, onDone }: { o: MerchantOrderDTO; view: View; onDone: () => void }) {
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
    <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">#{o.id} · {o.merchantName}</div>
          <div className="text-xs text-muted-foreground">Client: {o.clientName}</div>
        </div>
        <StatusPill label={o.status} tone="amber" className="shrink-0" />
      </div>
      <div className="text-xs">
        Items {formatPeso(o.itemSubtotal)} · Ref <span className="font-medium">{o.referenceNumber}</span>
        {o.proofUrl ? <> · <a href={o.proofUrl} target="_blank" rel="noopener noreferrer" className="underline text-primary">Proof</a></> : null}
      </div>
      {o.declineReason || o.adminNote ? <div className="text-xs text-muted-foreground">{o.declineReason ?? o.adminNote}</div> : null}

      {view === 'refunds' ? (
        <div className="text-xs">Send {formatPeso(o.itemSubtotal)} to client GCash <span className="font-medium">{o.clientGcashNumber ?? '—'}</span></div>
      ) : null}
      {view === 'payouts' ? (
        <div className="flex items-start gap-3 text-xs">
          <div>
            Send {formatPeso(o.itemSubtotal)} to <span className="font-medium">{o.merchantGcashAccountName ?? '—'}</span> · {o.merchantGcashMobileNumber ?? '—'}
          </div>
          {o.merchantGcashQrUrl ? <a href={o.merchantGcashQrUrl} target="_blank" rel="noopener noreferrer"><img src={o.merchantGcashQrUrl} alt="Merchant GCash QR" className="size-16 rounded border" /></a> : null}
        </div>
      ) : null}

      {view === 'payments' ? (
        <div className="space-y-2">
          <Input placeholder="Reject note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => run(() => ids.confirmPayment(o.id), 'Payment confirmed')}>Confirm</Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => run(() => ids.rejectPayment(o.id, note || undefined), 'Payment rejected')}>Reject</Button>
          </div>
        </div>
      ) : null}
      {view === 'refunds' || view === 'payouts' ? (
        <div className="flex gap-2">
          <Input placeholder="GCash reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Button size="sm" disabled={busy || !reference.trim()}
            onClick={() => run(() => (view === 'refunds' ? ids.refunded(o.id, reference.trim()) : ids.paidOut(o.id, reference.trim())), view === 'refunds' ? 'Marked refunded' : 'Marked paid')}>
            {view === 'refunds' ? 'Mark refunded' : 'Mark paid'}
          </Button>
        </div>
      ) : null}
      {view === 'decisions' ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => run(() => ids.refundOwed(o.id), 'Refund queued')}>Refund owed</Button>
          {o.preparedBeforeRiderQuit ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => ids.payoutDue(o.id), 'Payout queued')}>Pay merchant</Button>
          ) : null}
        </div>
      ) : null}
    </div>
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

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Button key={v.value} size="sm" variant={view === v.value ? 'default' : 'outline'} onClick={() => { setView(v.value); setPage(0) }}>
            {v.label}
          </Button>
        ))}
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {!isLoading && rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing here.</p> : null}
      {rows.map((o) => <OrderCard key={`${view}-${o.id}`} o={o} view={view} onDone={() => void mutate()} />)}
      {data ? <Pagination page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPageChange={setPage} /> : null}
    </div>
  )
}
