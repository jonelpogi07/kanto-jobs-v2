import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { CheckCircle2, ChevronDown, Coins, Loader2, MapPin, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { JobStatusBadge, NegotiableBadge } from '@/components/badges'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ReportNoShowModal } from '@/components/report-no-show-modal'
import { RatingModal } from '@/components/rating-modal'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useJobApplications, useMyJobs, useRefreshAll, useCrossTabRevalidation, useMyJobReview } from '@/hooks/use-api'
import { formatPay, formatSchedule, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { parseManilaDateTime } from '@/lib/date-time'
import { api } from '@/services/api'
import type { ApplicationDTO, JobPostDTO, UserSummaryDTO } from '@/types'
import { usePostJobModal } from '@/context/PostJobModalContext'
import { Loading, Empty } from '@/components/explore/mine/shared'
import { MyOrders } from '@/components/explore/mine/my-orders'
import { ApplicantRow } from '@/components/explore/mine/applicant-row'

export function PostedGigs({ include, emptyTitle, emptyBody, showOrders = false }: {
  include: (job: JobPostDTO) => boolean
  emptyTitle: string
  emptyBody: string
  showOrders?: boolean
}) {
  const { data, isLoading } = useMyJobs()
  const { open: openPostJob } = usePostJobModal()
  const { mutate: globalMutate } = useSWRConfig()
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'>('ALL')
  const [params] = useSearchParams()
  // ?gig=<id> deep links from Explore straight into that gig's applicants panel.
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => {
    const gigId = Number(params.get('gig'))
    return Number.isInteger(gigId) && gigId > 0 ? new Set([gigId]) : new Set()
  })
  const toggleExpanded = useCallback((id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const revalidateMyJobs = useCallback(() => void globalMutate('/jobs/mine'), [globalMutate])
  useCrossTabRevalidation(revalidateMyJobs)

  if (isLoading) return <Loading />
  const jobs = (data?.content ?? []).filter(include)
  if (jobs.length === 0) {
    // A paid order has no gig until the store accepts, so the orders list must show here too.
    return (
      <>
        {showOrders ? <div className="px-4 pt-4"><MyOrders /></div> : null}
        <Empty title={emptyTitle} body={emptyBody} cta="Post a gig" onClick={() => openPostJob()} />
      </>
    )
  }
  const filteredJobs = filter === 'ALL' ? jobs : jobs.filter((j) => j.status === filter)

  if (filter !== 'ALL' && filteredJobs.length === 0) {
    const statusMessages: Record<string, string> = {
      OPEN: 'No open gigs',
      IN_PROGRESS: 'No in-progress gigs',
      COMPLETED: 'No completed gigs',
      CANCELLED: 'No cancelled gigs',
    }
    return (
      <div className="flex flex-col gap-5 px-4 pt-4 pb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Filter by status</h2>
          <Select
            value={filter}
            onValueChange={(v) => setFilter((v as 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') ?? 'ALL')}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="OPEN">Open</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mx-4 mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <p className="font-semibold">{statusMessages[filter]}</p>
          <p className="text-sm text-muted-foreground">
            {filter === 'OPEN' && 'Your open gigs will appear here.'}
            {filter === 'IN_PROGRESS' && 'Gigs you\'re currently working on will appear here.'}
            {filter === 'COMPLETED' && 'Your completed gigs will appear here.'}
            {filter === 'CANCELLED' && 'Cancelled gigs will appear here.'}
          </p>
        </div>
      </div>
    )
  }

  const groups = [
    { label: 'Open', items: filteredJobs.filter((j) => j.status === 'OPEN') },
    { label: 'In Progress', items: filteredJobs.filter((j) => j.status === 'IN_PROGRESS') },
    { label: 'Completed', items: filteredJobs.filter((j) => j.status === 'COMPLETED') },
    { label: 'Cancelled', items: filteredJobs.filter((j) => j.status === 'CANCELLED') },
  ].filter((g) => g.items.length)

  return (
    <div className="flex flex-col gap-5 px-4 pt-4 pb-6">
      {showOrders ? <MyOrders /> : null}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Filter by status</h2>
        <Select
          value={filter}
          onValueChange={(v) => setFilter((v as 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') ?? 'ALL')}
        >
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All</SelectItem>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label} className="flex flex-col gap-3">
          <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{`${g.label} (${g.items.length})`}</h2>
          {g.items.map((job) => (
            <PostedJobCard key={job.id} job={job} isExpanded={expandedIds.has(job.id)} onToggle={() => toggleExpanded(job.id)} />
          ))}
        </section>
      ))}
    </div>
  )
}

function applicantRank(app: ApplicationDTO) {
  switch (app.status) {
    case 'INVITED':
      return 0
    case 'OFFERED':
      return 1
    case 'ACCEPTED':
      return 2
    case 'SCREENING':
      return 3
    case 'PENDING':
      return 4
    default:
      return 5
  }
}

function PostedJobCard({ job, isExpanded, onToggle }: { job: JobPostDTO; isExpanded: boolean; onToggle: () => void }) {
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [confirmScreening, setConfirmScreening] = useState(false)
  const [unlockingScreening, setUnlockingScreening] = useState(false)
  const { user } = useAuth()
  const isDirectService = job.sourceType === 'SERVICE'
  const screeningUnlocked = isDirectService || Boolean(job.isScreened)
  const { data: applicationsPage, isLoading } = useJobApplications(
    job.id,
    isExpanded,
  )
  const applications = applicationsPage?.content ?? []
  const accepted = applications.find((a) => a.status === 'ACCEPTED')
  // When the gigster cancels an accepted gig, the application becomes CANCELLED and the job becomes CANCELLED.
  // Keep a reference to it so the client can still report the gigster for a refund.
  const gigsterCancelledApp = applications.find((a) => a.status === 'CANCELLED' && job.status === 'CANCELLED')
  const reportedApplication = applications.find((a) => job.reportId && a.id === job.reportId)
  const targetApplication = accepted ?? gigsterCancelledApp ?? reportedApplication
  const inProgress = job.status === 'IN_PROGRESS'
  const completed = job.status === 'COMPLETED'
  const canReport = !!targetApplication && !job.reportedByMe
  const visibleApps = applications
    .filter((a) => a.status !== 'REJECTED' && a.status !== 'CANCELLED' && (!inProgress || a.status === 'ACCEPTED'))
    .sort((a, b) => applicantRank(a) - applicantRank(b) || b.createdAt.localeCompare(a.createdAt))
  const panelId = `applicants-${job.id}`
  const refreshAll = useRefreshAll()
  const canCancel = job.status === 'OPEN' || job.status === 'IN_PROGRESS'
  const applicationsList = applications
  const applicantCount = isExpanded && applicationsPage
    ? applicationsList.filter((a) => a.status !== 'REJECTED' && a.status !== 'CANCELLED').length
    : job.applicantCount ?? 0
  const hasApplicants = applicantCount > 0
  const screeningFee = job.screeningUnlockCost ?? 25
  const currentBalance = user?.gigCoins ?? 0
  const insufficientScreeningBalance = currentBalance < screeningFee
  const noShowRefund = !isDirectService && job.screeningFeePaid != null ? job.screeningFeePaid : 1
  const noShowRefundLabel = `${noShowRefund} GigCoin${noShowRefund === 1 ? '' : 's'}`
  const appealDeadline = parseManilaDateTime(job.appealDeadline)
  const reportWindowOpen = appealDeadline ? appealDeadline.getTime() > Date.now() : false
  
    // Load reviews for this job (to show rating status)
  const { data: myReviewForJob } = useMyJobReview(job.status === 'COMPLETED' ? job.id : undefined)
  const hasRatedByMe = !!myReviewForJob
  
  // Get the counterparty (gigster for client, client for gigster)
  const counterparty: UserSummaryDTO = accepted?.applicant ?? job.poster ?? { id: 0, fullName: '', avatarUrl: null, ratingAverage: 0, ratingCount: 0, completedGigs: 0, firstName: '', lastName: '', barangay: '', city: '', phoneVerified: false }

  async function cancel() {
    setCancelling(true)
    try {
      const updated = await api.jobs.cancel(job.id)
      const refunded = Boolean(updated.gigCoinRefunded)
      toast.success('Gig cancelled', {
        description: refunded
          ? 'The applicable GigCoin refund has been returned to your balance.'
          : 'Applicants have been notified. No posting fee was charged for this gig.',
      })
      setConfirmCancel(false)
      await refreshAll()
    } catch (e) {
      toast.error('Could not cancel gig', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setCancelling(false)
    }
  }

  async function unlockScreening() {
    setUnlockingScreening(true)
    try {
      const result = await api.jobs.screen(job.id)
      setConfirmScreening(false)
      toast.success('Applicant screening unlocked', {
        description: `${result.screeningFee} GigCoin${result.screeningFee === 1 ? '' : 's'} charged. You can now review applicants.`,
      })
      await refreshAll()
    } catch (e) {
      toast.error('Could not unlock screening', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setUnlockingScreening(false)
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <JobStatusBadge status={job.status} />
          <span className="text-xs text-muted-foreground">{timeAgo(job.createdAt)}</span>
        </div>
        {job.status === 'CANCELLED' && (
          <p className="text-xs text-muted-foreground">
            {job.gigCoinRefunded
              ? '1 GigCoin refunded to your balance.'
              : job.reportId
                ? `Reported &middot; appeal window ${reportWindowOpen ? 'open' : 'closed'}`
                : ''}
          </p>
        )}
        <div className="flex items-center gap-2">
          <Link to={`/jobs/${job.id}`} className="font-bold leading-snug hover:text-[var(--accent-ink)]">
            {job.title}
          </Link>
          {job.status === 'OPEN' && (
            <Link
              to={`/jobs/${job.id}/edit`}
              className="text-xs font-medium text-muted-foreground hover:text-[var(--accent-ink)] underline underline-offset-4"
              aria-label={`Edit ${job.title}`}
            >
              Edit
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="font-bold text-success-ink">{formatPay(job.amount, job.compensationType)}</span>
          {job.isNegotiable && <NegotiableBadge />}
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" aria-hidden="true" />
            {job.barangay}
          </span>
          <span>{formatSchedule(job)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-controls={panelId}
        className="flex w-full items-center justify-between border-t border-border bg-secondary/50 px-4 py-3 text-sm font-semibold hover:bg-secondary"
      >
        <span>
          {job.status === 'OPEN'
            ? `${applicantCount} applicant${applicantCount === 1 ? '' : 's'}`
            : inProgress
              ? 'Accepted applicant'
              : 'Applicants'}
          {job.status === 'OPEN' && applicantCount > 0 ? (
            <span className="ml-2 rounded-full bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">Review</span>
          ) : null}
        </span>
        <ChevronDown className={cn('size-4 transition-transform', isExpanded && 'rotate-180')} aria-hidden="true" />
      </button>

      {!isDirectService && !job.isScreened && applicantCount > 0 ? (
        <div className="flex items-center justify-between gap-3 border-t border-border bg-primary-soft/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Unlock applicant screening</p>
            <p className="text-xs text-muted-foreground">
              One-time fee: {screeningFee} GigCoin{screeningFee === 1 ? '' : 's'}
            </p>
          </div>
          <Button className="shrink-0" onClick={() => setConfirmScreening(true)}>
            <Coins className="size-4" aria-hidden="true" />
            Screen
          </Button>
        </div>
      ) : null}

      {isExpanded ? (
        <div id={panelId} className="flex flex-col gap-3 border-t border-border p-4">
          {isLoading ? (
            <Loading />
          ) : !applications.length ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {job.status === 'CANCELLED'
                ? 'No pitches received — this gig has been cancelled.'
                : 'No pitches yet. Urgent gigs usually get pitches within the hour.'}
            </p>
          ) : visibleApps.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {inProgress ? 'No accepted applicant for this gig yet.' : 'No active applicants for this gig.'}
            </p>
) : (
            <>
              {!screeningUnlocked ? (
                <p className="text-xs text-muted-foreground">
                  🔒 Names, photos, pitches and chat unlock once you screen this gig.
                </p>
              ) : null}
              {visibleApps.map((app) => (
                <ApplicantRow key={app.id} app={app} job={job} locked={!screeningUnlocked} />
              ))}
               {canReport && job.status === 'IN_PROGRESS' ? (
                 <Button className="h-11 bg-success font-bold hover:bg-success/90" onClick={() => setReviewOpen(true)}>
                   <CheckCircle2 aria-hidden="true" />
                   Mark Completed &amp; Rate
                 </Button>
               ) : null}
               {canReport && job.status === 'IN_PROGRESS' ? (
                 <Button variant="destructive" className="h-10 font-semibold" onClick={() => setReportOpen(true)}>
                   Report Cancelled / Gigster No-Show
                 </Button>
               ) : null}
               {canReport && job.status === 'IN_PROGRESS' ? (
                 <p className="text-xs text-muted-foreground">
                   Reporting starts a 24-hour appeal window. If the no-show is confirmed, {noShowRefundLabel} will be refunded to your balance.
                 </p>
               ) : null}
               {canReport && job.status === 'CANCELLED' && !job.reportId ? (
                 <Button variant="destructive" className="h-10 font-semibold" onClick={() => setReportOpen(true)}>
                   Report Gigster Cancelled
                 </Button>
               ) : null}
               {canReport && job.status === 'CANCELLED' && !job.reportId ? (
                 <p className="text-xs text-muted-foreground">
                   Reporting starts a 24-hour appeal window. If the no-show is confirmed, {noShowRefundLabel} will be refunded to your balance.
                 </p>
               ) : null}
                {job.reportId && !job.reportedByMe ? (
                  <p className="text-xs text-muted-foreground">
                    A report is already open for this gig. Follow it in your messages.
                  </p>
                ) : null}
            </>
          )}
          {canCancel && (
            <div className="mt-2 flex flex-col gap-1">
              <Button
                variant="destructive"
                className="h-10 font-semibold"
                onClick={() => setConfirmCancel(true)}
                disabled={cancelling}
              >
                <X className="size-4" />
                Cancel Gig
              </Button>
              <div className="text-xs leading-relaxed">
                {!hasApplicants ? (
                  <p className="text-success-ink">
                    {isDirectService
                      ? 'This direct service booking was charged at posting; its booking terms still apply.'
                      : 'This gig was free to post; there is no unfilled-posting refund.'}
                  </p>
                ) : isDirectService ? (
                  <p className="text-muted-foreground">
                    Direct service bookings are paid at posting and do not use applicant screening.
                  </p>
                ) : job.isScreened ? (
                  <p className="text-warning-ink font-medium">
                    Screening has been unlocked for this gig. The screening fee is not refunded on cancellation.
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Posting is free. A screening fee is charged only if you unlock applicant reviews.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      ) : null}

              {accepted ? (
         <RatingModal
           job={job}
           counterparty={accepted.applicant}
           open={reviewOpen}
           onOpenChange={setReviewOpen}
           hasRatedByMe={hasRatedByMe}
           myReview={myReviewForJob ?? null}
         />
       ) : null}
       {completed && counterparty && !hasRatedByMe && user && user.id !== job.poster.id ? (
         // Gigster can rate client after completion
         <RatingModal
           job={job}
           counterparty={job.poster}
           open={reviewOpen}
           onOpenChange={setReviewOpen}
           hasRatedByMe={hasRatedByMe}
           myReview={myReviewForJob ?? null}
         />
       ) : null}<ReportNoShowModal
          open={reportOpen}
          onOpenChange={setReportOpen}
          reasons={['Gigster Cancelled', 'Gigster No-Show']}
          loading={reporting}
onSubmit={async (_reason, _note) => {
            setReporting(true)
            try {
              await api.jobs.reportNoShow(job.id)
              toast.success('Report submitted')
              setReportOpen(false)
              await refreshAll()
            } catch (cause) {
              toast.error('Could not submit report', {
                description: cause instanceof Error ? cause.message : 'Please try again.',
              })
            } finally {
              setReporting(false)
            }
          }}
        />
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        intent="destructive"
        title="Cancel this gig?"
        description="This will stop new pitches and notify applicants. This action cannot be undone."
        confirmLabel="Yes, cancel gig"
        cancelLabel="Keep gig"
        loading={cancelling}
        onConfirm={cancel}
      />
      <Dialog open={confirmScreening} onOpenChange={(open) => !unlockingScreening && setConfirmScreening(open)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Unlock applicant screening?</DialogTitle>
            <DialogDescription>
              This one-time fee unlocks applicant profiles and lets you screen applicants for this gig.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-xl bg-muted/50 p-3 text-sm">
            <div className="flex justify-between gap-3">
              <span>Screening fee</span>
              <strong>{screeningFee} GigCoin{screeningFee === 1 ? '' : 's'}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span>Current balance</span>
              <strong>{currentBalance} GigCoin{currentBalance === 1 ? '' : 's'}</strong>
            </div>
          </div>
          {insufficientScreeningBalance ? (
            <p className="text-sm text-destructive" role="alert">
              Insufficient balance. Top up your GigCoins before screening this gig.
            </p>
          ) : null}
          <DialogFooter className="flex flex-row gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setConfirmScreening(false)}
              disabled={unlockingScreening}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={() => void unlockScreening()}
              disabled={unlockingScreening || insufficientScreeningBalance}
            >
              {unlockingScreening ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Confirm &amp; Screen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  )
}
