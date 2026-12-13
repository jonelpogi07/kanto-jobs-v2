import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowRightLeft, CheckCircle2, Loader2, Undo2 } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatPay, formatPeso } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { ApplicationDTO, CompensationType, OfferParty } from '@/types'

const NOTE_MAX = 500
const DEFAULT_MAX_ROUNDS = 5

/** True while a price is waiting for a reply from either side. */
export function isNegotiating(app: ApplicationDTO) {
  return app.offerStatus === 'PENDING_POSTER' || app.offerStatus === 'PENDING_APPLICANT'
}

/** Whether it is `viewer`'s turn to accept, counter or decline the price on the table. */
export function isMyTurn(app: ApplicationDTO, viewer: OfferParty) {
  return (app.offerStatus === 'PENDING_POSTER' && viewer === 'POSTER')
    || (app.offerStatus === 'PENDING_APPLICANT' && viewer === 'APPLICANT')
}

interface OfferNegotiationPanelProps {
  app: ApplicationDTO
  viewer: OfferParty
  /** Posted gig budget; it only changes once a price is accepted. */
  budget: number
  compensationType: CompensationType
  /** Before screening is unlocked the poster may look but not act. */
  readOnly?: boolean
  /** Direct gigster booking: the booker accepting hires at once, so the copy says so. */
  booking?: boolean
  /** Gigster booking the client left at a fixed price: pending prices can be answered but not countered. */
  fixedPrice?: boolean
  onChanged: () => Promise<unknown> | void
}

/** Turn pill, price trail, the price on the table and the accept / counter / withdraw actions. */
export function OfferNegotiationPanel({ app, viewer, budget, compensationType, readOnly, booking, fixedPrice, onChanged }: OfferNegotiationPanelProps) {
  const [busy, setBusy] = useState<'accept' | 'withdraw' | null>(null)
  const [counterOpen, setCounterOpen] = useState(false)
  if (!isNegotiating(app) || app.quoteAmount == null || app.activeOfferId == null) return null

  const offerId = app.activeOfferId
  const amount = app.quoteAmount
  const myTurn = isMyTurn(app, viewer)
  const sentByMe = app.offerBy === viewer
  const roundsLeft = (app.maxOfferRounds ?? DEFAULT_MAX_ROUNDS) - (app.offerRound ?? 0)
  const other = viewer === 'POSTER' ? 'applicant' : 'poster'
  const pill = myTurn
    ? viewer === 'POSTER' ? 'Awaiting your reply' : 'Counteroffer received'
    : viewer === 'POSTER' ? 'Counter sent · Awaiting applicant' : "Awaiting poster's reply"
  // Offer 0 is the applicant's opening price; everything after it is a counteroffer.
  const label = offerId === 0
    ? sentByMe ? 'Your offer' : 'Their offer'
    : sentByMe ? 'Your counteroffer' : 'Their counteroffer'
  const note = app.offerHistory?.[offerId]?.note

  async function run(kind: 'accept' | 'withdraw') {
    setBusy(kind)
    try {
      if (kind === 'accept') {
        await api.applications.acceptOffer(app.id, offerId)
        toast.success(viewer === 'POSTER' ? (booking ? 'Booking confirmed' : 'Price accepted') : "You're hired!", {
          description: viewer === 'POSTER' && booking
            ? `Hired at ${formatPay(amount, compensationType)}. The gig is now in progress.`
            : viewer === 'POSTER'
            ? `Offer sent at ${formatPay(amount, compensationType)}. Your budget updates once they accept.`
            : `You accepted ${formatPay(amount, compensationType)}. The gig is now in progress.`,
        })
      } else {
        await api.applications.withdrawOffer(app.id, offerId)
        toast.success('Counteroffer withdrawn', { description: `The ${other}'s previous price is back on the table.` })
      }
    } catch (e) {
      toast.error(kind === 'accept' ? 'Could not accept the price' : 'Could not withdraw the counteroffer', {
        description: e instanceof Error ? e.message : 'Please try again.',
      })
    } finally {
      setBusy(null)
      await onChanged() // also refreshes a stale price after a 409
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary-soft px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
            myTurn ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
          )}
        >
          {pill}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {roundsLeft > 0 ? `${roundsLeft} counter${roundsLeft === 1 ? '' : 's'} left` : 'No counters left'}
        </span>
      </div>
      <OfferTrail app={app} viewer={viewer} budget={budget} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--accent-ink)]">{label}</span>
        <span className="text-sm font-bold text-[var(--accent-ink)]">{formatPay(amount, compensationType)}</span>
      </div>
      {note ? <p className="text-xs italic text-muted-foreground">{`"${note}"`}</p> : null}

      {readOnly ? null : myTurn ? (
        <>
          <p className="text-[11px] text-muted-foreground">
            {viewer === 'POSTER' && booking
              ? 'Accepting hires them at this price and starts the gig.'
              : viewer === 'POSTER'
              ? 'Accepting sends them an offer at this price. Your gig budget only changes once they accept it.'
              : 'Accepting hires you at this price and starts the gig.'}
          </p>
          <Button className="h-10 text-xs font-bold sm:text-sm" onClick={() => run('accept')} disabled={busy != null}>
            {busy === 'accept' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
            {`Accept ${formatPay(amount, compensationType)}`}
          </Button>
          {fixedPrice ? null : (
          <Button
            variant="outline"
            className="h-10 text-xs font-bold sm:text-sm"
            onClick={() => setCounterOpen(true)}
            disabled={busy != null || roundsLeft <= 0}
          >
            <ArrowRightLeft className="size-4" aria-hidden="true" />
            {roundsLeft > 0 ? 'Counter Offer' : 'Counteroffer limit reached'}
          </Button>
          )}
        </>
      ) : sentByMe && viewer === 'POSTER' && offerId > 0 ? (
        <Button variant="outline" className="h-10 text-xs font-bold sm:text-sm" onClick={() => run('withdraw')} disabled={busy != null}>
          {busy === 'withdraw' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Undo2 className="size-4" aria-hidden="true" />}
          Withdraw Offer
        </Button>
      ) : null}

      <CounterOfferSheet
        open={counterOpen}
        onClose={() => setCounterOpen(false)}
        applicationId={app.id}
        offerId={offerId}
        budget={budget}
        current={amount}
        compensationType={compensationType}
        onSent={onChanged}
      />
    </div>
  )
}

/** Compact trail, e.g. "Posted ₱150 → Applicant ₱300 → You ₱225". Withdrawn prices are left out. */
export function OfferTrail({ app, viewer, budget }: { app: ApplicationDTO; viewer: OfferParty; budget: number }) {
  const steps = (app.offerHistory ?? []).filter((e) => e.status !== 'WITHDRAWN')
  if (!steps.length) return null
  const name = (by: OfferParty) => (by === viewer ? 'You' : by === 'POSTER' ? 'Poster' : 'Applicant')
  return (
    <p className="flex flex-wrap items-center gap-x-1 text-[11px] text-muted-foreground" aria-label="Price history">
      <span>{`Posted ${formatPeso(budget)}`}</span>
      {steps.map((e, i) => (
        <span key={i} className={cn(i === steps.length - 1 && 'font-semibold text-foreground')}>
          {`→ ${name(e.senderRole)} ${formatPeso(e.amount)}`}
        </span>
      ))}
    </p>
  )
}

interface CounterOfferSheetProps {
  open: boolean
  onClose: () => void
  applicationId: number
  /** Null for a gigster's first counter on a booking. */
  offerId: number | null
  budget: number
  current: number
  compensationType: CompensationType
  /** Replaces the gig counter call (stays reuse this sheet). */
  submit?: (amount: number, note?: string) => Promise<unknown>
  baseLabel?: string
  onSent: () => Promise<unknown> | void
}

export function CounterOfferSheet({ open, onClose, applicationId, offerId, budget, current, compensationType, submit, baseLabel = 'Gig base budget', onSent }: CounterOfferSheetProps) {
  const [value, setValue] = useState('')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const amount = Number(value)
  const valid = value !== '' && Number.isFinite(amount) && amount >= 1 && amount <= 1_000_000 && amount !== current
  const base = value !== '' && Number.isFinite(amount) ? amount : current // what ±₱25 steps from
  const set = (n: number) => setValue(String(Math.max(1, Math.round(n))))

  function close() {
    if (sending) return
    setValue('')
    setNote('')
    onClose()
  }

  async function send() {
    if (!valid) return
    setSending(true)
    try {
      await (submit ? submit(amount, note.trim() || undefined) : api.applications.counterOffer(applicationId, offerId, amount, note.trim() || undefined))
      toast.success('Counteroffer sent', { description: `${formatPay(amount, compensationType)} is now waiting for their reply.` })
      setValue('')
      setNote('')
      onClose()
    } catch (e) {
      toast.error('Could not send counteroffer', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setSending(false)
      await onSent()
    }
  }

  const chips: { label: string; to: number }[] = [
    { label: 'Split the difference', to: (budget + current) / 2 },
    { label: '-₱25', to: base - 25 },
    { label: '+₱25', to: base + 25 },
    { label: `Original Budget (${formatPeso(budget)})`, to: budget },
  ]

  return (
    <BottomSheetModal isOpen={open} onClose={close} title="Counter Offer">
      <form
        className="flex flex-col gap-4 overflow-y-auto p-4"
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
      >
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-secondary px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">{baseLabel}</dt>
            <dd className="text-sm font-bold">{formatPay(budget, compensationType)}</dd>
          </div>
          <div className="rounded-lg bg-primary-soft px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">Current active offer</dt>
            <dd className="text-sm font-bold text-[var(--accent-ink)]">{formatPay(current, compensationType)}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="counter-amount" className="text-sm font-semibold">Your price</label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden="true">₱</span>
            <Input
              id="counter-amount"
              type="number"
              inputMode="decimal"
              min={1}
              max={1_000_000}
              step="1"
              placeholder={String(Math.round((budget + current) / 2))}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="h-12 pl-7 text-lg font-bold"
              autoFocus
            />
          </div>
          {value !== '' && amount === current ? (
            <p className="text-xs text-warning-ink">That is already the price on the table.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => set(c.to)}
              className="rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-semibold hover:bg-secondary/70"
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="counter-note" className="text-sm font-semibold">
            Note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="counter-note"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. ₱225 if pickup only at McDo Anupul"
            rows={2}
          />
          <p className="text-right text-[11px] text-muted-foreground">{`${note.length}/${NOTE_MAX}`}</p>
        </div>

        <Button type="submit" className="h-12 w-full font-bold" disabled={!valid || sending}>
          {sending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {valid ? `Send Counteroffer (${formatPay(amount, compensationType)})` : 'Send Counteroffer'}
        </Button>
      </form>
    </BottomSheetModal>
  )
}
