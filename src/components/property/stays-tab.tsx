import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BedDouble, Loader2, MessageCircle } from 'lucide-react'
import { UserAvatar } from '@/components/user-avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StarInput } from '@/components/rating'
import { useMyStays } from '@/hooks/use-api'
import { api } from '@/services/api'
import { manilaDateKey } from '@/lib/date-time'
import { formatPeso, formatStayDates, STAY_STATUS_LABELS } from '@/lib/format'
import type { StayBookingDTO, StayStatus } from '@/types'

interface StayCardProps {
  stay: StayBookingDTO
  ownerView: boolean
  busy: boolean
  onAct: (stay: StayBookingDTO, action: () => Promise<unknown>, message: string) => Promise<boolean>
  onOwnerCancel: (stay: StayBookingDTO) => void
  onRate: (stay: StayBookingDTO) => void
}

/** Same soft badge colours the rest of Explore uses for state. */
const STATUS_STYLES: Record<StayStatus, string> = {
  PENDING: 'bg-warning-soft text-warning-ink',
  CONFIRMED: 'bg-[var(--accent-soft)] text-[var(--accent-ink)]',
  CHECKED_IN: 'bg-success-soft text-success-ink',
  COMPLETED: 'bg-secondary text-muted-foreground',
  CANCELLED: 'bg-secondary text-muted-foreground',
  NO_SHOW: 'bg-destructive/10 text-destructive',
}

function StayCard({ stay, ownerView, busy, onAct, onOwnerCancel, onRate }: StayCardProps) {
  // Manila date, matching the backend's stay-state checks.
  const today = manilaDateKey(new Date()) ?? ''
  // The owner may withdraw a confirmed stay; the guest may also withdraw a pending request before check-in.
  const canCancel = ownerView
    ? stay.status === 'CONFIRMED'
    : (stay.status === 'CONFIRMED' || stay.status === 'PENDING') && today < stay.checkIn
  const nights = `${stay.nights} night${stay.nights === 1 ? '' : 's'}`

  // One primary step at a time; the rest stay quiet so the next action reads first.
  const primary = !ownerView ? null
    : stay.status === 'PENDING' ? { label: 'Confirm', run: () => onAct(stay, () => api.stays.confirm(stay.id), 'Stay confirmed') }
      : stay.status === 'CONFIRMED' && today >= stay.checkIn ? { label: 'Check in', run: () => onAct(stay, () => api.stays.checkIn(stay.id), 'Guest checked in') }
        : stay.status === 'CHECKED_IN' && today >= stay.checkOut ? { label: 'Complete', run: () => onAct(stay, () => api.stays.complete(stay.id), 'Stay completed') }
          : null

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3">
      <div className="flex gap-3">
        <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
          {stay.property.thumbnailImage ? (
            <img src={stay.property.thumbnailImage} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <span className="flex size-full items-center justify-center text-muted-foreground">
              <BedDouble className="size-5" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <Link to={`/properties/${stay.property.id}`} className="min-w-0 truncate font-bold leading-snug hover:text-[var(--accent-ink)]">
              {stay.property.name}
            </Link>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLES[stay.status]}`}>
              {STAY_STATUS_LABELS[stay.status]}
            </span>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {stay.roomType.name} · {stay.quantity} room{stay.quantity === 1 ? '' : 's'}
          </p>
          <p className="truncate text-xs font-semibold">
            {formatStayDates(stay.checkIn, stay.checkOut)} · {nights}
          </p>
        </div>
      </div>

      {ownerView ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-secondary/60 px-2.5 py-2">
          <UserAvatar user={stay.guest} className="size-7" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{stay.guest.fullName}</p>
            <p className="text-[11px] text-muted-foreground">{stay.guests} guest{stay.guests === 1 ? '' : 's'}</p>
          </div>
          <p className="shrink-0 text-xs font-bold tabular-nums">{formatPeso(stay.totalPrice)}</p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Pay at the property: {formatPeso(stay.totalPrice)}</p>
      )}

      {stay.cancelReason ? <p className="text-xs text-muted-foreground italic">Reason: {stay.cancelReason}</p> : null}
      {!ownerView && stay.status === 'PENDING' ? (
        <p className="text-xs font-semibold text-muted-foreground">Waiting for the host to confirm</p>
      ) : null}

      <div className="flex items-center gap-1.5">
        {stay.threadId != null ? (
          <Link
            to={`/messages/${stay.threadId}`}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold transition-colors hover:text-foreground"
          >
            <MessageCircle className="size-3.5" aria-hidden="true" /> Chat
          </Link>
        ) : null}
        {ownerView && stay.status === 'PENDING' ? (
          <Button variant="outline" size="sm" className="h-9 px-3 text-xs" disabled={busy} onClick={() => onOwnerCancel(stay)}>
            Decline
          </Button>
        ) : null}
        {canCancel ? (
          <Button variant="outline" size="sm" className="h-9 px-3 text-xs" disabled={busy}
            onClick={() => ownerView
              ? onOwnerCancel(stay)
              : void onAct(stay, () => api.stays.cancel(stay.id), stay.status === 'PENDING' ? 'Request withdrawn' : 'Stay cancelled')}>
            Cancel
          </Button>
        ) : null}
        {ownerView && stay.status === 'CONFIRMED' && today >= stay.checkIn ? (
          <Button variant="outline" size="sm" className="h-9 px-3 text-xs" disabled={busy} onClick={() => void onAct(stay, () => api.stays.noShow(stay.id), 'Marked as no-show')}>
            No-show
          </Button>
        ) : null}
        {stay.status === 'COMPLETED' ? (
          <Button variant="outline" size="sm" className="h-9 px-3 text-xs" onClick={() => onRate(stay)}>Rate</Button>
        ) : null}
        {primary ? (
          <Button size="sm" className="ml-auto h-9 shrink-0 px-4 text-xs font-bold" disabled={busy} onClick={() => void primary.run()}>
            {primary.label}
          </Button>
        ) : null}
      </div>
    </article>
  )
}

/** Guest stays and the owner's incoming stays, with the actions each side may take. */
export function StaysTab({ side }: { side: 'guest' | 'owner' }) {
  const { data: sideStays, mutate: mutateSide } = useMyStays({ role: side })
  const [busyId, setBusyId] = useState<number | null>(null)
  const [cancelTarget, setCancelTarget] = useState<StayBookingDTO | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [rateTarget, setRateTarget] = useState<StayBookingDTO | null>(null)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')

  async function refresh() {
    await mutateSide()
  }

  async function act(stay: StayBookingDTO, action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusyId(stay.id)
    try {
      await action()
      toast.success(message)
      await refresh()
      return true
    } catch (e) {
      toast.error('Could not update the stay', { description: e instanceof Error ? e.message : 'Please try again.' })
      return false
    } finally {
      setBusyId(null)
    }
  }

  function startOwnerCancel(stay: StayBookingDTO) {
    setCancelTarget(stay)
    setCancelReason('')
  }

  function startRate(stay: StayBookingDTO) {
    setRateTarget(stay)
    setRating(0)
    setComment('')
  }

  async function submitCancel() {
    if (!cancelTarget) return
    if (!cancelReason.trim()) {
      toast.error('A reason is required')
      return
    }
    const pending = cancelTarget.status === 'PENDING'
    const ok = await act(cancelTarget, () => pending
      ? api.stays.decline(cancelTarget.id, { reason: cancelReason.trim() })
      : api.stays.cancel(cancelTarget.id, { reason: cancelReason.trim() }),
      pending ? 'Request declined' : 'Stay cancelled')
    if (ok) {
      setCancelTarget(null)
      setCancelReason('')
    }
  }

  async function submitRating() {
    if (!rateTarget || rating === 0) return
    setBusyId(rateTarget.id)
    try {
      await api.stays.review(rateTarget.id, { rating, comment })
      toast.success('Rating saved')
      setRateTarget(null)
      setRating(0)
      setComment('')
    } catch (e) {
      toast.error('Could not save the rating', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setBusyId(null)
    }
  }

  const stays = sideStays ?? []
  const loading = sideStays === undefined

  if (loading) {
    return (
      <div className="flex justify-center py-12" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="sr-only">Loading stays</span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      {side === 'guest' ? (
        <section aria-label="My stays" className="flex flex-col gap-3">
          {stays.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
              <BedDouble className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No stays booked yet</p>
              <Link to="/explore?tab=properties" className="text-sm font-semibold text-[var(--accent-ink)] underline">Find a place to stay</Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {stays.map((stay) => <li key={stay.id}><StayCard stay={stay} ownerView={false} busy={busyId === stay.id} onAct={act} onOwnerCancel={startOwnerCancel} onRate={startRate} /></li>)}
            </ul>
          )}
        </section>
      ) : (
        <section aria-label="Incoming stays" className="flex flex-col gap-3">
          {stays.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
              No bookings at your properties yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {stays.map((stay) => <li key={stay.id}><StayCard stay={stay} ownerView busy={busyId === stay.id} onAct={act} onOwnerCancel={startOwnerCancel} onRate={startRate} /></li>)}
            </ul>
          )}
        </section>
      )}

      <Dialog open={cancelTarget != null} onOpenChange={(open) => { if (!open) setCancelTarget(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{cancelTarget?.status === 'PENDING' ? 'Decline request' : 'Cancel this stay'}</DialogTitle>
            <DialogDescription>The guest will be told why in your chat.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="stay-cancel-reason">Reason</Label>
            <Textarea id="stay-cancel-reason" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={3}
              placeholder="The room is under repair..." />
          </div>
          <DialogFooter>
            <Button className="w-full" disabled={!cancelReason.trim()} onClick={() => void submitCancel()}>
              {cancelTarget?.status === 'PENDING' ? 'Decline request' : 'Cancel the stay'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rateTarget != null} onOpenChange={(open) => { if (!open) setRateTarget(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rate this stay</DialogTitle>
            <DialogDescription>{rateTarget?.property.name}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-2">
            <StarInput value={rating} onChange={setRating} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="stay-rating-comment">Review (optional)</Label>
            <Textarea id="stay-rating-comment" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button className="w-full" disabled={rating === 0} onClick={() => void submitRating()}>Save rating</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
