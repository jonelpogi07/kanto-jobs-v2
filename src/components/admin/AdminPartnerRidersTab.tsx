import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useFlaggedRiderOrders, usePartnerRiders, useUnpaidRiderFees } from '@/hooks/use-admin-api'
import { formatPeso } from '@/lib/rider-order'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { PartnerRiderDTO, PartnerRiderStatus, RiderModerationRequest } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill } from './admin-shared'

const STATUS_FILTERS: { value: 'ALL' | PartnerRiderStatus; label: string }[] = [
  { value: 'PENDING_ADMIN', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All' },
]

const STATUS_TONE: Record<PartnerRiderStatus, 'gray' | 'green' | 'blue' | 'amber' | 'red'> = {
  PENDING_ADMIN: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'red',
}

const STATUS_LABEL: Record<PartnerRiderStatus, string> = {
  PENDING_ADMIN: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
}

const VEHICLE_LABEL: Record<string, string> = {
  MOTORCYCLE: 'Motorcycle',
  BICYCLE: 'Bicycle',
  E_BIKE: 'E-bike',
  OTHER: 'Other',
}

const ACTION_DONE: Record<RiderModerationRequest['action'], string> = {
  APPROVE: 'Rider approved',
  REJECT: 'Rider rejected',
  SUSPEND: 'Rider suspended',
  REINSTATE: 'Rider reinstated',
}

type PendingAction = { rider: PartnerRiderDTO; action: RiderModerationRequest['action'] }

/** Partner Rider applications, moderation, and the flagged-order queue. */
export function AdminPartnerRidersTab() {
  const [status, setStatus] = useState<'ALL' | PartnerRiderStatus>('PENDING_ADMIN')
  const [page, setPage] = useState(0)
  const { data, isLoading, mutate } = usePartnerRiders(status === 'ALL' ? undefined : status, page)
  const { data: flagged, mutate: mutateFlagged } = useFlaggedRiderOrders()
  const { data: unpaidFees, mutate: mutateUnpaidFees } = useUnpaidRiderFees()
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const riders = data?.content ?? []
  const flaggedOrders = [
    ...(flagged?.delivery ?? []).map((order) => ({ order, path: `/orders/${order.id}` })),
  ]

  async function markFeePaid(id: number) {
    setSaving(true)
    try {
      await api.admin.markRiderFeePaid(id)
      toast.success('Delivery fee marked as paid')
      await mutateUnpaidFees()
    } catch (cause) {
      toast.error('Could not mark the fee as paid', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  async function moderate(rider: PartnerRiderDTO, action: RiderModerationRequest['action'], reason?: string) {
    setSaving(true)
    try {
      await api.admin.moderatePartnerRider(rider.id, { action, note: reason })
      toast.success(ACTION_DONE[action])
      setPending(null)
      setNote('')
      await mutate()
      await mutateFlagged()
    } catch (cause) {
      toast.error('Could not update the rider', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <section className="flex flex-col gap-3" aria-label="Partner Rider applications">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => {
                setStatus(filter.value)
                setPage(0)
              }}
              className={cn(
                'h-8 shrink-0 rounded-full border px-3 text-xs font-semibold',
                status === filter.value ? 'border-foreground bg-foreground text-background' : 'border-border bg-card text-muted-foreground',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {isLoading ? <Loading label="Loading riders" /> : null}
        {!isLoading && riders.length === 0 ? <EmptyState title="No riders here" body="Applications show up in Pending." /> : null}

        <ul className="flex flex-col gap-3">
          {riders.map((rider) => (
            <li key={rider.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{rider.userName}</p>
                  <p className="text-xs text-muted-foreground">
                    {VEHICLE_LABEL[rider.vehicleType] ?? rider.vehicleType}
                    {rider.plateNumber ? ` · ${rider.plateNumber}` : ''}
                    {rider.isAvailable ? ' · Available' : ''}
                  </p>
                </div>
                <StatusPill label={STATUS_LABEL[rider.status]} tone={STATUS_TONE[rider.status]} />
              </div>

              <div className="flex flex-wrap gap-2">
                {rider.validIdUrl ? (
                  <a href={rider.validIdUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--accent-ink)] underline">
                    Valid ID
                  </a>
                ) : null}
                {rider.gcashQrUrl ? (
                  <a href={rider.gcashQrUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--accent-ink)] underline">
                    GCash QR
                  </a>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                GCash: {rider.gcashAccountName ?? '—'} · {rider.gcashNumber ?? '—'}
              </p>
              {rider.adminNote ? <p className="text-xs text-muted-foreground">Note: {rider.adminNote}</p> : null}

              <div className="flex flex-wrap gap-2">
                {rider.status === 'PENDING_ADMIN' ? (
                  <>
                    <Button size="sm" className="font-bold" disabled={saving} onClick={() => void moderate(rider, 'APPROVE')}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => { setPending({ rider, action: 'REJECT' }); setNote('') }}>Reject</Button>
                  </>
                ) : null}
                {rider.status === 'APPROVED' ? (
                  <Button size="sm" variant="destructive" disabled={saving} onClick={() => { setPending({ rider, action: 'SUSPEND' }); setNote('') }}>Suspend</Button>
                ) : null}
                {rider.status === 'SUSPENDED' ? (
                  <Button size="sm" variant="outline" disabled={saving} onClick={() => void moderate(rider, 'REINSTATE')}>Reinstate</Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        {data ? (
          <Pagination page={page} totalPages={data.totalPages} totalElements={data.totalElements} onPageChange={setPage} />
        ) : null}
      </section>

      <section className="flex flex-col gap-3" aria-label="Unpaid delivery fees">
        <h2 className="text-sm font-bold">Store has not paid the rider</h2>
        {!unpaidFees || unpaidFees.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            Every store has handed the delivery fee over. Unpaid fees show up here.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {unpaidFees.map((order) => (
              <li key={`fee-${order.id}`} className="flex flex-col gap-2 rounded-2xl border border-warning-border bg-warning-soft p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">Order #{order.id} · {order.merchantName}</p>
                    <p className="text-xs text-muted-foreground">
                      Rider {order.rider?.name ?? '—'} · Fee {formatPeso(order.deliveryFee)} · {order.status.replaceAll('_', ' ')}
                      {order.riderFeeReportedAt ? ' · Rider reported it' : ''}
                    </p>
                  </div>
                  <StatusPill label="Unpaid" tone="amber" />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link to={`/orders/${order.id}`} className="text-xs font-semibold text-[var(--accent-ink)] underline">
                    Open order
                  </Link>
                  <Button size="sm" variant="outline" disabled={saving} onClick={() => void markFeePaid(order.id)}>
                    Mark paid
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label="Flagged orders">
        <h2 className="text-sm font-bold">Flagged orders</h2>
        {flaggedOrders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No flagged orders. Quiet riders and stale orders show up here.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {flaggedOrders.map(({ order, path }) => (
              <li key={path} className="flex flex-col gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{order.flagReason ?? 'Flagged'}</p>
                    <p className="text-xs text-muted-foreground">
                      Client {order.clientName} · Rider {order.rider?.name ?? '—'} · {formatPeso(order.totalPayable)}
                    </p>
                  </div>
                  <StatusPill label={order.status.replaceAll('_', ' ')} tone="red" />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link to={path} className="text-xs font-semibold text-[var(--accent-ink)] underline">
                    Open order
                  </Link>
                  {order.rider ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={saving}
                      onClick={() => void moderate(
                        { id: order.rider!.id } as PartnerRiderDTO,
                        'SUSPEND',
                        order.flagReason ?? 'Suspended from a flagged order',
                      )}
                    >
                      Suspend rider
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{pending?.action === 'REJECT' ? 'Reject this rider?' : 'Suspend this rider?'}</DialogTitle>
            <DialogDescription>The rider sees your note. Unpaid orders they hold are released.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rider-moderation-note">Note</Label>
            <Textarea id="rider-moderation-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} className="min-h-20" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!note.trim() || saving}
              onClick={() => pending && void moderate(pending.rider, pending.action, note.trim())}
            >
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {pending?.action === 'REJECT' ? 'Reject rider' : 'Suspend rider'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
