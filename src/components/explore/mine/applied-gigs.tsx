import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ArrowRightLeft, Loader2, MessageCircle, Star, UserCheck, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApplicationStatusBadge, NegotiableBadge } from '@/components/badges'
import { ContactBar } from '@/components/contact-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReportNoShowModal } from '@/components/report-no-show-modal'
import { UserAvatar } from '@/components/user-avatar'
import { useMyApplications, useRefreshAll, useCrossTabRevalidation } from '@/hooks/use-api'
import { canChat, contactShared } from '@/lib/application-access'
import { APPLICATION_STATUS_LABELS, formatPay, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { ApplicationDTO, ApplicationStatus } from '@/types'
import { CounterOfferSheet, OfferNegotiationPanel, isMyTurn, isNegotiating } from '@/components/offer-negotiation'
import { Loading, Empty } from '@/components/explore/mine/shared'

/** A direct gigster booking still awaiting the gigster's answer; the price may be countered. */
const isBooking = (app: ApplicationDTO) => app.status === 'INVITED' && app.job?.targetGigsterId != null

export function AppliedGigs({ include, emptyTitle, emptyBody }: {
  include: (app: ApplicationDTO) => boolean
  emptyTitle: string
  emptyBody: string
}) {
  const { data, isLoading } = useMyApplications()
  const refreshAll = useRefreshAll()
  const navigate = useNavigate()
  const [cancelTarget, setCancelTarget] = useState<ApplicationDTO | null>(null)
  const [reportTarget, setReportTarget] = useState<ApplicationDTO | null>(null)
  const [reporting, setReporting] = useState(false)
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  const [responding, setResponding] = useState<{ id: number; accept: boolean } | null>(null)
  const [counterTarget, setCounterTarget] = useState<ApplicationDTO | null>(null)
  const [filter, setFilter] = useState<'ALL' | ApplicationStatus>('ALL')
  const apps = (data?.content ?? []).filter(include)
  const filteredApps =
    filter === 'ALL'
      ? apps
      : filter === 'PENDING'
        ? apps.filter((a) => a.status === 'PENDING' || a.status === 'INVITED')
        : apps.filter((a) => a.status === filter)
  const cancelTargetTitle = useMemo(() => cancelTarget?.job?.title ?? 'this gig', [cancelTarget])
  const isWithdrawing = cancelTarget?.status === 'ACCEPTED'
  const isDecliningCounter = cancelTarget != null && isMyTurn(cancelTarget, 'APPLICANT')
  // While negotiating, cancelling means declining their counteroffer or withdrawing your own price.
  const withdrawLabel = (app: ApplicationDTO) =>
    !isNegotiating(app) ? 'Cancel' : isMyTurn(app, 'APPLICANT') ? 'Decline' : 'Withdraw Application'

  useCrossTabRevalidation(refreshAll)

  if (isLoading) return <Loading />
  if (apps.length === 0) {
    return <Empty title={emptyTitle} body={emptyBody} cta="Explore gigs" to="/explore" />
  }

  async function cancel() {
    if (!cancelTarget) return
    setCancellingId(cancelTarget.id)
    try {
      await api.applications.cancel(cancelTarget.id)
      toast.success('Application cancelled', {
        description: `Your pitch for "${cancelTargetTitle}" has been withdrawn.`,
        action: {
          label: 'Explore gigs',
          onClick: () => navigate('/explore'),
        },
      })
      setCancelTarget(null)
      await refreshAll()
    } catch (e) {
      toast.error('Could not cancel application', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setCancellingId(null)
    }
  }

  async function respond(app: ApplicationDTO, accept: boolean) {
    setResponding({ id: app.id, accept })
    try {
      await api.applications.respondToInvitation(app.id, accept)
      toast.success(accept ? 'Accepted' : 'Declined', {
        description: accept
          ? 'The client has been notified. Contact details unlock once you are hired.'
          : 'You have been removed from this gig.',
      })
      await refreshAll()
    } catch (e) {
      toast.error(accept ? 'Could not accept invitation' : 'Could not decline invitation', {
        description: e instanceof Error ? e.message : 'Please try again.',
      })
    } finally {
      setResponding(null)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Filter by status</h2>
        <Select
          value={filter}
          onValueChange={(v) => setFilter((v as 'ALL' | ApplicationStatus) ?? 'ALL')}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All</SelectItem>
            <SelectItem value="INVITED">Invited</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="SCREENING">Screening</SelectItem>
            <SelectItem value="ACCEPTED">Accepted</SelectItem>
            <SelectItem value="REJECTED">Declined</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <ul className="flex flex-col gap-3">
        {filteredApps.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
            No {filter !== 'ALL' ? APPLICATION_STATUS_LABELS[filter as ApplicationStatus].toLowerCase() : 'applications'}.
          </li>
        ) : null}
        {filteredApps.map((app) => (
          <li key={app.id}>
            <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <ApplicationStatusBadge status={app.status} />
                <span className="text-xs text-muted-foreground">{`Sent ${timeAgo(app.createdAt)}`}</span>
              </div>
              {app.job ? (
                <>
                   <div className="flex items-center gap-2">
                      <Link to={`/jobs/${app.job.id}`} className="font-bold leading-snug hover:text-[var(--accent-ink)]">
                        {app.job.title}
                      </Link>
                      {isBooking(app) && app.job.isNegotiable && <NegotiableBadge />}
                    </div>
                   <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <UserAvatar user={app.job.poster} className="size-5 text-[9px]" />
                    <span className="truncate">{app.job.poster?.fullName ?? 'Client'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-success-ink">{formatPay(app.job.amount, app.job.compensationType)}</span>
                  </div>
                </>
              ) : null}
              {app.pitch && app.pitch !== 'Invited by client to apply for this gig.' ? (
                <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground italic">{`"${app.pitch}"`}</p>
              ) : null}
              {app.job && isNegotiating(app) && (app.status === 'PENDING' || app.status === 'SCREENING' || isBooking(app)) && app.job.status === 'OPEN' ? (
                <OfferNegotiationPanel
                  app={app}
                  viewer="APPLICANT"
                  booking={isBooking(app)}
                  fixedPrice={isBooking(app) && !app.job.isNegotiable}
                  budget={app.job.amount}
                  compensationType={app.job.compensationType}
                  onChanged={refreshAll}
                />
              ) : app.quoteAmount ? (
                <p className="text-xs font-semibold text-muted-foreground">
                  {`${app.offerStatus === 'ACCEPTED' ? 'Agreed price' : 'Your price'}: ${formatPay(app.quoteAmount, app.job?.compensationType ?? 'FIXED')}`}
                </p>
              ) : null}
               {contactShared(app.status) && app.posterContact && app.job ? (
                 app.job.status === 'COMPLETED' ? (
                   <p className="flex items-center gap-1.5 text-sm font-semibold text-success-ink">
                     <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                     Gig completed. Great work!
                   </p>
                 ) : (
                   <ContactBar contact={app.posterContact} name={app.job.poster?.fullName ?? 'Client'} />
                 )
               ) : app.status === 'INVITED' || app.status === 'OFFERED' ? (
                 <>
                   <p className="rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
                     {app.status === 'OFFERED' ? 'The client offered you this gig.' : 'The client invited you to apply.'}
                   </p>
                   <p className="text-xs text-muted-foreground">
                     {app.status === 'OFFERED'
                       ? 'Accept the offer to take the gig. Contact numbers and the exact place show once you both accept.'
                       : 'Accept the invitation and your application goes to their screening.'}
                   </p>
                 </>
               ) : app.status === 'PENDING' ? (
                 <p className="text-xs text-muted-foreground">🔒 Messaging unlocks when the client screens you. Contact numbers and the exact place show once you both accept.</p>
               ) : app.status === 'SCREENING' ? (
                 <p className="text-xs text-muted-foreground">You can message the client. Contact numbers and the exact place show once you both accept.</p>
               ) : null}
               <div className="flex flex-col gap-2">
                 {app.status === 'INVITED' || app.status === 'OFFERED' ? (
                   <div className={cn('grid w-full gap-2', isBooking(app) && isNegotiating(app) ? 'grid-cols-1' : 'grid-cols-2')}>
                     <Button
                       variant="destructive"
                       className="h-10 font-bold"
                       onClick={() => respond(app, false)}
                       disabled={responding?.id === app.id}
                     >
                       {responding?.id === app.id && !responding.accept ? (
                         <Loader2 className="animate-spin" aria-hidden="true" />
                       ) : (
                         <X className="size-4" />
                       )}
                       Decline
                     </Button>
                     {isBooking(app) && isNegotiating(app) ? null : (
                     <Button
                       className="h-10 font-bold"
                       onClick={() => respond(app, true)}
                       disabled={responding?.id === app.id}
                     >
                       {responding?.id === app.id && responding.accept ? (
                         <Loader2 className="animate-spin" aria-hidden="true" />
                       ) : (
                         <UserCheck className="size-4" />
                       )}
                       {app.status === 'OFFERED' ? 'Accept Offer' : 'Accept Invitation'}
                     </Button>
                     )}
                   </div>
                 ) : null}
                 {isBooking(app) && app.job?.isNegotiable && !isNegotiating(app) && app.job?.status === 'OPEN' ? (
                   <Button variant="outline" className="h-10 w-full font-bold" onClick={() => setCounterTarget(app)} disabled={responding?.id === app.id}>
                     <ArrowRightLeft className="size-4" aria-hidden="true" />
                     Counter Offer
                   </Button>
                 ) : null}
{canChat(app.status) ? (
                    <>
                      <Link to={`/messages/${app.id}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 w-full font-bold')}>
                        <MessageCircle aria-hidden="true" />
                        {app.job ? `Message ${(app.job.poster?.fullName ?? 'Client').split(' ')[0]}` : 'Message client'}
                      </Link>
                      {app.job?.status !== 'COMPLETED' && app.job?.status !== 'CANCELLED' ? (
                        <Button
                          variant="destructive"
                          className="h-10 w-full font-bold"
                          onClick={() => setCancelTarget(app)}
                          disabled={cancellingId === app.id}
                        >
                          {cancellingId === app.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <X className="size-4" />}
                          {app.status === 'ACCEPTED' ? 'Withdraw from Gig' : withdrawLabel(app)}
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                  {!app.reportedByMe &&
                    app.status !== 'REJECTED' &&
                    app.job?.status !== 'COMPLETED' &&
                    (app.status === 'ACCEPTED' || app.job?.status === 'CANCELLED') ? (
                    <Button variant="destructive" className="h-10 w-full font-bold" onClick={() => setReportTarget(app)}>
                      {app.job?.status === 'CANCELLED' ? 'Report Client Cancelled / No-Show' : 'Report Cancelled / Client No-Show'}
                    </Button>
                  ) : null}
                  {app.status === 'PENDING' && (
                    <Button
                      variant="destructive"
                      className="h-10 w-full font-bold"
                      onClick={() => setCancelTarget(app)}
                      disabled={cancellingId === app.id}
                    >
                      {cancellingId === app.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <X className="size-4" />}
                      {withdrawLabel(app)}
                    </Button>
                  )}
                </div>
            </article>
          </li>
        ))}
      </ul>

      {counterTarget?.job ? (
        <CounterOfferSheet
          open
          onClose={() => setCounterTarget(null)}
          applicationId={counterTarget.id}
          offerId={null}
          budget={counterTarget.job.amount}
          current={counterTarget.job.amount}
          compensationType={counterTarget.job.compensationType}
          baseLabel="Booker's price"
          onSent={refreshAll}
        />
      ) : null}

      <ReportNoShowModal
        open={reportTarget != null}
        onOpenChange={(o) => !o && setReportTarget(null)}
        reasons={['Client Cancelled', 'Client No-Show']}
        loading={reporting}
        onSubmit={async (_reason, _note) => {
          if (!reportTarget) return
          setReporting(true)
          try {
            await api.applications.reportNoShow(reportTarget.id)
            toast.success('Report submitted')
            setReportTarget(null)
            await refreshAll()
          } finally {
            setReporting(false)
          }
        }}
      />
      <ConfirmDialog
        open={cancelTarget != null}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        intent="destructive"
        title={isWithdrawing ? 'Withdraw from gig?' : isDecliningCounter ? 'Decline their counteroffer?' : 'Cancel your application?'}
        description={isWithdrawing
          ? `Withdrawing from "${cancelTargetTitle}" will reopen the gig for other applicants and notify the client. Your application will be cancelled.`
          : isDecliningCounter
            ? `This declines the price and withdraws your pitch for "${cancelTargetTitle}". To keep talking, send a counteroffer instead.`
            : `Your pitch for "${cancelTargetTitle}" will be withdrawn. You can apply again later if the gig is still open.`}
        confirmLabel={isWithdrawing ? 'Withdraw from gig' : isDecliningCounter ? 'Decline & withdraw' : 'Cancel application'}
        cancelLabel="Keep application"
        loading={cancellingId != null}
        onConfirm={cancel}
      />
    </div>
  )
}
