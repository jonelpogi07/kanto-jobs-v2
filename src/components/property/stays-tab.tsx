import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BedDouble, Loader2, MapPin, MessageCircle } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { NegotiableBadge } from '@/components/badges'
import { CounterOfferSheet } from '@/components/offer-negotiation'
import { StarInput } from '@/components/rating'
import { UserAvatar } from '@/components/user-avatar'
import { useMyStays } from '@/hooks/use-api'
import { api } from '@/services/api'
import { manilaDateKey } from '@/lib/date-time'
import { formatPeso, formatStayDates, STAY_STATUS_LABELS, timeAgo } from '@/lib/format'
import { STAY_MAX_ROUNDS, stayAwaitingMe } from '@/lib/stay-negotiation'
import { cn } from '@/lib/utils'
import type { StayBookingDTO, StayStatus } from '@/types'

/** Owner or guest ask that needs one confirmation before it happens. */
type AskKind = 'checkin' | 'noshow' | 'withdraw'
interface Ask {
  stay: StayBookingDTO
  kind: AskKind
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

interface StayCardProps {
  stay: StayBookingDTO
  ownerView: boolean
  busy: boolean
  onAct: (stay: StayBookingDTO, action: () => Promise<unknown>, message: string) => Promise<boolean>
  onOwnerCancel: (stay: StayBookingDTO) => void
  onAsk: (stay: StayBookingDTO, kind: AskKind) => void
  onRate: (stay: StayBookingDTO) => void
  onCounter: (stay: StayBookingDTO) => void
}

function StayCard({ stay, ownerView, busy, onAct, onOwnerCancel, onAsk, onRate, onCounter }: StayCardProps) {
  // Manila date, matching the backend's stay-state checks.
  const today = manilaDateKey(new Date()) ?? ''
  // The owner may withdraw a confirmed stay; the guest may also withdraw a pending request before check-in.
  const canCancel = ownerView
    ? stay.status === 'CONFIRMED'
    : (stay.status === 'CONFIRMED' || stay.status === 'PENDING') && today < stay.checkIn
  const nights = `${stay.nights} night${stay.nights === 1 ? '' : 's'}`

  // One primary step at a time; the rest stay quiet so the next action reads first.
  const awaitingMe = stayAwaitingMe(stay, ownerView ? 'owner' : 'guest')
  const counterTotal = stay.status === 'PENDING' ? stay.counterTotal : null
  const roundsLeft = STAY_MAX_ROUNDS - stay.counterRound
  const acceptCounter = { label: `Accept ${formatPeso(counterTotal ?? 0)}`, run: () => onAct(stay, () => api.stays.acceptCounter(stay.id, stay.counterRound), 'Stay confirmed') }
  const primary = stay.status === 'PENDING' ? (
    !awaitingMe ? null
      : counterTotal != null ? acceptCounter
        : { label: 'Confirm', run: () => onAct(stay, () => api.stays.confirm(stay.id), 'Stay confirmed') })
    : !ownerView ? null
      : stay.status === 'CONFIRMED' && today >= stay.checkIn ? { label: 'Check in', run: () => onAsk(stay, 'checkin') }
        : stay.status === 'CHECKED_IN' && today >= stay.checkOut ? { label: 'Complete', run: () => onAct(stay, () => api.stays.complete(stay.id), 'Stay completed') }
          : null

  const quiet: { label: string; onClick: () => void; destructive?: boolean; disabled?: boolean }[] = []
  if (awaitingMe && stay.negotiable) quiet.push({ label: roundsLeft > 0 ? 'Counter' : 'No counters left', onClick: () => onCounter(stay), disabled: roundsLeft <= 0 })
  if (ownerView && stay.status === 'PENDING') quiet.push({ label: 'Decline', onClick: () => onOwnerCancel(stay), destructive: true })
  if (canCancel) quiet.push({
    label: 'Cancel',
    onClick: () => ownerView ? onOwnerCancel(stay) : onAsk(stay, 'withdraw'),
    destructive: ownerView,
  })
  if (ownerView && stay.status === 'CONFIRMED' && today >= stay.checkIn) {
    quiet.push({ label: 'No-show', onClick: () => onAsk(stay, 'noshow'), destructive: true })
  }
  if (stay.status === 'COMPLETED') quiet.push({ label: 'Rate', onClick: () => onRate(stay) })

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLES[stay.status]}`}>
            {STAY_STATUS_LABELS[stay.status]}
          </span>
          <span className="text-xs text-muted-foreground">{timeAgo(stay.createdAt)}</span>
        </div>
        {stay.negotiable && <NegotiableBadge className="self-start" />}
        <Link to={`/properties/${stay.property.id}`} className="font-bold leading-snug hover:text-[var(--accent-ink)]">
          {stay.property.name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {counterTotal != null ? (
            <>
              <span className="font-bold text-success-ink">{formatPeso(counterTotal)}</span>
              <span className="line-through">{formatPeso(stay.originalTotal)}</span>
            </>
          ) : (
            <span className="font-bold text-success-ink">{formatPeso(stay.totalPrice)}</span>
          )}
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            {stay.property.barangay}
          </span>
          <span>{formatStayDates(stay.checkIn, stay.checkOut)}</span>
        </div>
      </div>

      <div className="border-t border-border bg-secondary/50 px-4 py-2.5 text-sm font-semibold">
        {ownerView ? 'Guest' : 'Room'}
      </div>

      <div className="flex flex-col gap-3 border-t border-border p-4">
        {ownerView ? (
          <div className="flex items-start gap-3 rounded-xl border border-border p-3">
            <UserAvatar user={stay.guest} className="size-10" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="truncate text-sm font-bold">{stay.guest.fullName}</p>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <BedDouble className="size-3 shrink-0" aria-hidden="true" />
                {stay.roomType.name} Â· {stay.quantity} room{stay.quantity === 1 ? '' : 's'}
              </span>
              <span className="text-xs text-muted-foreground">
                {stay.guests} guest{stay.guests === 1 ? '' : 's'} Â· {nights} Â· pay at the property
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <BedDouble className="size-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
            <span>
              {stay.roomType.name} Â· {stay.quantity} room{stay.quantity === 1 ? '' : 's'} Â· {stay.guests} guest{stay.guests === 1 ? '' : 's'} Â· {nights}
            </span>
          </div>
        )}

        {(stay.status === 'CONFIRMED' || stay.status === 'CHECKED_IN' || stay.status === 'COMPLETED') && stay.serviceFee > 0 ? (
          <div className="space-y-1 rounded-xl bg-secondary/60 px-3 py-2 text-sm">
            <p className="flex justify-between"><span>Stay total</span><span>{formatPeso(stay.totalPrice)}</span></p>
            <p className="flex justify-between"><span>Service fee ({stay.serviceFeePercent ?? 10}%)</span><span>{formatPeso(stay.serviceFee)}</span></p>
            <p className="flex justify-between font-bold"><span>Total</span><span>{formatPeso(stay.clientTotal)}</span></p>
            {ownerView ? (
              <p className="text-xs text-muted-foreground">
                Service fee ({stay.serviceFeePercent ?? 10}%) {formatPeso(stay.serviceFee)} — deducted from your GigCoins on stay completion
              </p>
            ) : null}
          </div>
        ) : null}
        {stay.cancelReason ? <p className="text-xs text-muted-foreground italic">Reason: {stay.cancelReason}</p> : null}
        {stay.status === 'PENDING' ? (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs font-semibold text-warning-ink">
            {awaitingMe
              ? counterTotal != null
                ? `${ownerView ? 'The guest countered' : 'The host countered'} at ${formatPeso(counterTotal)} (was ${formatPeso(stay.originalTotal)}). ${roundsLeft > 0 ? `${roundsLeft} counter${roundsLeft === 1 ? '' : 's'} left.` : 'No counters left.'}`
                : stay.negotiable ? 'New request. Confirm, counter or decline it.' : 'New request. Confirm or decline it.'
              : ownerView
                ? `Waiting for the guest. You countered ${formatPeso(counterTotal ?? 0)} (was ${formatPeso(stay.originalTotal)}).`
                : counterTotal != null
                  ? `Waiting for the host. You countered ${formatPeso(counterTotal)} (was ${formatPeso(stay.originalTotal)}).`
                  : 'Waiting for the host to confirm'}
          </p>
        ) : null}

        {quiet.length ? (
          <div className={cn('grid gap-2', quiet.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
            {quiet.map((action) => (
              <Button
                key={action.label}
                variant={action.destructive ? 'destructive' : 'outline'}
                className="h-10 w-full px-3 text-xs font-bold"
                disabled={busy || action.disabled}
                onClick={() => action.onClick()}
              >
                {action.label}
              </Button>
            ))}
          </div>
        ) : null}

        {stay.threadId != null ? (
          <Link to={`/messages/${stay.threadId}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 w-full font-bold')}>
            <MessageCircle aria-hidden="true" />
            Message
          </Link>
        ) : null}

        {primary ? (
          <Button className="h-11 w-full text-sm font-bold" disabled={busy} onClick={() => void primary.run()}>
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
  const [counterTarget, setCounterTarget] = useState<StayBookingDTO | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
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

  async function submitAsk() {
    if (!ask) return
    const { stay, kind } = ask
    const ok = kind === 'checkin'
      ? await act(stay, () => api.stays.checkIn(stay.id), 'Guest checked in')
      : kind === 'noshow'
        ? await act(stay, () => api.stays.noShow(stay.id), 'Marked as no-show')
        : await act(stay, () => api.stays.cancel(stay.id), stay.status === 'PENDING' ? 'Request withdrawn' : 'Stay cancelled')
    if (ok) setAsk(null)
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

  const askFirst = ask ? ask.stay.guest.fullName.split(' ')[0] : ''
  const askCopy = !ask ? null
    : ask.kind === 'checkin' ? {
        title: `Check in ${askFirst}?`,
        description: `${ask.stay.roomType.name} at ${ask.stay.property.name}, ${formatStayDates(ask.stay.checkIn, ask.stay.checkOut)}. The guest is told they are checked in.`,
        confirmLabel: 'Check in',
        cancelLabel: 'Not yet',
        intent: 'success' as const,
      } : ask.kind === 'noshow' ? {
        title: `Mark ${askFirst} as a no-show?`,
        description: `This ends the booking for ${ask.stay.property.name}. The guest is told, and this cannot be undone.`,
        confirmLabel: 'Mark no-show',
        cancelLabel: 'Keep booking',
        intent: 'destructive' as const,
      } : {
        title: ask.stay.status === 'PENDING' ? 'Withdraw this request?' : 'Cancel this stay?',
        description: `${ask.stay.property.name} will be told the rooms are free again. This cannot be undone.`,
        confirmLabel: ask.stay.status === 'PENDING' ? 'Withdraw request' : 'Cancel stay',
        cancelLabel: 'Keep it',
        intent: 'destructive' as const,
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
              {stays.map((stay) => (
                <li key={stay.id}>
                  <StayCard stay={stay} ownerView={false} busy={busyId === stay.id} onAct={act}
                    onOwnerCancel={startOwnerCancel} onAsk={(stay, kind) => setAsk({ stay, kind })} onRate={startRate}
                    onCounter={setCounterTarget} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-label="Incoming stays" className="flex flex-col gap-3">
          {stays.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-10 text-center">
              <BedDouble className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No bookings at your properties yet</p>
              <p className="text-sm text-muted-foreground">Guest requests appear here.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {stays.map((stay) => (
                <li key={stay.id}>
                  <StayCard stay={stay} ownerView busy={busyId === stay.id} onAct={act}
                    onOwnerCancel={startOwnerCancel} onAsk={(stay, kind) => setAsk({ stay, kind })} onRate={startRate}
                    onCounter={setCounterTarget} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {askCopy ? (
        <ConfirmDialog
          open={ask != null}
          onOpenChange={(open) => { if (!open) setAsk(null) }}
          title={askCopy.title}
          description={askCopy.description}
          confirmLabel={askCopy.confirmLabel}
          cancelLabel={askCopy.cancelLabel}
          intent={askCopy.intent}
          loading={busyId != null && busyId === ask?.stay.id}
          onConfirm={submitAsk}
        />
      ) : null}

      {counterTarget ? (
        <CounterOfferSheet
          open
          onClose={() => setCounterTarget(null)}
          applicationId={counterTarget.id}
          offerId={null}
          budget={counterTarget.originalTotal}
          current={counterTarget.counterTotal ?? counterTarget.totalPrice}
          compensationType="FIXED"
          baseLabel="Original total"
          submit={(totalPrice, note) => api.stays.counter(counterTarget.id, { totalPrice, note, counterRound: counterTarget.counterRound })}
          onSent={refresh}
        />
      ) : null}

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
