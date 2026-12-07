import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { CheckCircle2, ChevronDown, Coins, Inbox, Loader2, Lock, MapPin, MessageCircle, Star, UserCheck, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApplicationStatusBadge, JobStatusBadge, NegotiableBadge, SkillTag, VerifiedBadge } from '@/components/badges'
import { ContactBar } from '@/components/contact-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { PageHeader } from '@/components/layout/app-shell'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { RatingInline } from '@/components/rating'
import { RequireAuth } from '@/components/require-auth'
import { ReportNoShowModal } from '@/components/report-no-show-modal'
import { RatingModal, getWorkTypeForJob } from '@/components/rating-modal'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { UserAvatar } from '@/components/user-avatar'
import { useJobApplications, useMyApplications, useMyJobs, useRefreshAll, useCrossTabRevalidation, CHAT_THREADS_KEY, useMyServiceProvider, useUserReviews } from '@/hooks/use-api'
import { APPLICATION_STATUS_LABELS, formatPay, formatSchedule, timeAgo, CATEGORY_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { parseManilaDateTime } from '@/lib/date-time'
import { api } from '@/services/api'
import type { ApplicationDTO, ApplicationStatus, ChatThreadDTO, JobPostDTO, UserSummaryDTO } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { usePostJobModal } from '@/context/PostJobModalContext'

export function MyGigsPage() {
  const { user } = useAuth()
  const { data: serviceProvider } = useMyServiceProvider()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const tab = requestedTab === 'applied' ? 'applied' : requestedTab === 'direct' && serviceProvider ? 'direct' : 'posted'
  const refreshAll = useRefreshAll()
  useDocumentTitle('My Gigs')
  return (
    <PullToRefresh onRefresh={refreshAll} className="flex flex-col">
      <PageHeader
        title="My Gigs"
        action={
          user ? <GigCoinBadge /> : null
        }
      />
      <RequireAuth title="Log in to see your gigs">
        <Tabs
          value={tab}
          onValueChange={(v) => setSearchParams({ tab: v }, { replace: true })}
          className="gap-0"
        >
          <div className="px-4 pt-3">
            <TabsList className={`grid h-11 w-full ${serviceProvider ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <TabsTrigger value="posted" className="text-sm font-semibold">
                Posted by Me
              </TabsTrigger>
              <TabsTrigger value="applied" className="text-sm font-semibold">
                Applied by Me
              </TabsTrigger>
              {serviceProvider ? (
                <TabsTrigger value="direct" className="text-sm font-semibold">
                  Direct Requests
                </TabsTrigger>
              ) : null}
            </TabsList>
          </div>
          <TabsContent value="posted">
            <PostedTab />
          </TabsContent>
          <TabsContent value="applied">
            <AppliedTab />
          </TabsContent>
          {serviceProvider ? (
            <TabsContent value="direct">
              <DirectRequestsTab providerId={serviceProvider.id} />
            </TabsContent>
          ) : null}
        </Tabs>
      </RequireAuth>
    </PullToRefresh>
  )
}

function Loading() {
  return (
    <div className="flex justify-center py-12" role="status">
      <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

function Empty({
  title,
  body,
  cta,
  to,
  onClick,
}: {
  title: string
  body: string
  cta: string
  to?: string
  onClick?: () => void
}) {
  return (
    <div className="mx-4 mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      {onClick ? (
        <Button className="mt-2" onClick={onClick}>
          {cta}
        </Button>
      ) : to ? (
        <Link to={to} className={cn(buttonVariants(), 'mt-2')}>
          {cta}
        </Link>
      ) : null}
    </div>
  )
}

function PostedTab() {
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
  const jobs = data?.content ?? []
  if (jobs.length === 0) {
    return <Empty title="No gigs posted yet" body="Need help with an errand or repair?" cta="Post a gig" onClick={() => openPostJob()} />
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
    isExpanded && screeningUnlocked,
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
    .filter((a) => a.status !== 'REJECTED' && (!inProgress || a.status === 'ACCEPTED'))
    .sort((a, b) => applicantRank(a) - applicantRank(b) || b.createdAt.localeCompare(a.createdAt))
  const panelId = `applicants-${job.id}`
  const refreshAll = useRefreshAll()
  const canCancel = job.status === 'OPEN' || job.status === 'IN_PROGRESS'
  const applicationsList = applications
  const applicantCount = isExpanded && screeningUnlocked
    ? applicationsList.filter((a) => a.status !== 'REJECTED').length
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
  const { data: reviewsPage } = useUserReviews(user?.id ?? 0)
  const myReviews = reviewsPage?.content ?? []
  const myReviewForJob = myReviews.find(r => r.workId === job.id)
  const hasRatedByMe = !!myReviewForJob
  
  // Get the counterparty (gigster for client, client for gigster)
  const counterparty: UserSummaryDTO = accepted?.applicant ?? job.poster ?? { id: 0, fullName: '', avatarUrl: null, ratingAverage: 0, ratingCount: 0, completedGigs: 0, firstName: '', lastName: '', barangay: '', city: '', phoneVerified: false }
  const workType = getWorkTypeForJob(job)
  const workId = job.id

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
          {!screeningUnlocked ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              {applicantCount > 0
                ? `There ${applicantCount === 1 ? 'is' : 'are'} ${applicantCount} applicant${applicantCount === 1 ? '' : 's'}. Unlock screening to view profiles and review applicants.`
                : 'No applicants yet. Screening is not available until someone applies.'}
            </p>
          ) : isLoading ? (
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
              {visibleApps.map((app) => (
                <ApplicantRow key={app.id} app={app} job={job} />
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
           workType={workType}
           workId={workId}
           open={reviewOpen}
           onOpenChange={setReviewOpen}
           hasRatedByMe={hasRatedByMe}
           counterpartyRating={myReviewForJob ?? null}
         />
       ) : null}
       {completed && counterparty && !hasRatedByMe && user && user.id !== job.poster.id ? (
         // Gigster can rate client after completion
         <RatingModal
           job={job}
           counterparty={job.poster}
           workType={workType}
           workId={workId}
           open={reviewOpen}
           onOpenChange={setReviewOpen}
           hasRatedByMe={hasRatedByMe}
           counterpartyRating={myReviewForJob ?? null}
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

function ApplicantRow({ app, job }: { app: ApplicationDTO; job: JobPostDTO }) {
  const refreshAll = useRefreshAll()
  const navigate = useNavigate()
  const { mutate: globalMutate } = useSWRConfig()
  const { user } = useAuth()
  const [screening, setScreening] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [acceptingQuote, setAcceptingQuote] = useState(false)
  const [declining, setDeclining] = useState(false)
  const [confirmDecline, setConfirmDecline] = useState(false)
  const [confirmScreen, setConfirmScreen] = useState(false)
  const isInvited = app.status === 'INVITED'
  const isOffered = app.status === 'OFFERED'
  const isScreening = app.status === 'SCREENING'
  const isAccepted = app.status === 'ACCEPTED'
  const contactUnlocked = isAccepted
  const messagingUnlocked = isScreening || isAccepted
  const dimmed = !contactUnlocked && job.status !== 'OPEN'

  async function confirmScreenFn() {
    setConfirmScreen(false)
    await screen()
  }

  async function screen() {
    setScreening(true)
    try {
   await api.applications.screen(app.id)
   toast.success(`Screening ${app.applicant.fullName.split(' ')[0]}`, {
     description: 'Direct messaging and contact details are now unlocked.',
   })
   await refreshAll()
   upsertScreeningThread()
   void globalMutate(CHAT_THREADS_KEY)
    } catch (e) {
      toast.error('Could not screen applicant', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setScreening(false)
    }
  }

  function upsertScreeningThread() {
    const viewerId = user?.id
    if (viewerId == null) return
    const posterId = job.poster.id
    const isPoster = posterId === viewerId
    const thread: ChatThreadDTO = {
      id: app.id,
      jobId: job.id,
      jobTitle: job.title,
      jobStatus: job.status,
      applicationId: app.id,
      applicationStatus: 'SCREENING',
      posterId,
      otherUser: isPoster ? app.applicant : job.poster,
      lastMessage: null,
      lastMessageAt: null,
      unreadCount: 0,
      updatedAt: app.createdAt,
    }
    globalMutate(CHAT_THREADS_KEY, (current: ChatThreadDTO[] | undefined) => {
      const list = current ?? []
      if (list.some((t) => t.id === thread.id)) return list
      return [thread, ...list]
    }, false)
  }

  async function accept() {
    setAccepting(true)
    try {
      await api.applications.accept(app.id)
      toast.success(`Offer sent to ${app.applicant.fullName.split(' ')[0]}`, {
        description: 'They have to accept it before the gig starts.',
      })
      await refreshAll()
    } catch (e) {
      toast.error('Could not accept applicant', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setAccepting(false)
    }
  }

  async function acceptQuote() {
    setAcceptingQuote(true)
    try {
      await api.applications.acceptQuotation(app.id)
      toast.success('Quotation accepted', {
        description: `Offer sent at ${formatPay(app.quoteAmount ?? 0, job.compensationType)}. The budget updates once they accept.`,
      })
      await refreshAll()
    } catch (e) {
      toast.error('Could not accept quotation', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setAcceptingQuote(false)
    }
  }

  async function decline() {
    setDeclining(true)
    try {
      await api.applications.decline(app.id)
      toast.success('Applicant declined', { description: 'They have been notified of your decision.' })
      setConfirmDecline(false)
      await refreshAll()
    } catch (e) {
      toast.error('Could not decline applicant', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setDeclining(false)
    }
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-3',
        isAccepted ? 'border-success/40 bg-success-soft/40' : 'border-border',
        dimmed && 'opacity-60',
      )}
    >
      <div className="flex items-start gap-3">
        <UserAvatar user={app.applicant} className="size-10" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-bold">{app.applicant.fullName}</p>
            {app.applicant.phoneVerified ? <VerifiedBadge compact /> : null}
          </div>
<div className="flex flex-col gap-0.5">
              <div className="inline-flex items-center gap-2">
                <RatingInline average={app.applicant.ratingAverage} count={app.applicant.ratingCount} />
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {app.applicantCompletedGigs ?? app.applicant.completedGigs ?? app.applicant.ratingCount} gigs completed
                </span>
              </div>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <MapPin className="size-3 shrink-0" aria-hidden="true" />
                {app.applicant.barangay}
              </span>
            </div>
        </div>
        {app.status !== 'PENDING' ? <ApplicationStatusBadge status={app.status} /> : null}
      </div>
      {app.quoteAmount && (app.status === 'PENDING' || app.status === 'SCREENING') && job.status === 'OPEN' ? (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/30 bg-primary-soft px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--accent-ink)]">Their price</span>
            <span className="text-sm font-bold text-[var(--accent-ink)]">{formatPay(app.quoteAmount, job.compensationType)}</span>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Agreeing sends them an offer at this price. Your gig budget only changes once they accept it.
          </p>
          <Button
            className="h-10 text-xs font-bold sm:text-sm"
            onClick={acceptQuote}
            disabled={acceptingQuote || accepting || declining || screening}
          >
            {acceptingQuote ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
            Accept their price
          </Button>
        </div>
      ) : null}
      {app.pitch ? (
        <p className="text-sm leading-relaxed text-foreground/90">{`"${app.pitch}"`}</p>
      ) : null}
      {app.applicant.skills.length ? (
        <div className="flex flex-wrap gap-1.5">
          {app.applicant.skills.map((s) => (
            <SkillTag key={s}>{CATEGORY_LABELS[s as keyof typeof CATEGORY_LABELS] ?? s}</SkillTag>
          ))}
        </div>
      ) : null}
      {contactUnlocked && app.applicantContact ? (
        <ContactBar contact={app.applicantContact} name={app.applicant.fullName} />
      ) : null}
       {messagingUnlocked ? (
         <button
           type="button"
           onClick={() => { void globalMutate('/chat/threads'); navigate(`/messages/${app.id}`) }}
           className={cn(buttonVariants({ variant: 'outline' }), 'h-10 w-full font-bold')}
         >
           <MessageCircle aria-hidden="true" />
           Message
         </button>
       ) : (isInvited || isOffered) && job.status === 'OPEN' ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">
             {isOffered
               ? '🔒 Offer sent — waiting for the gigster to accept.'
               : '🔒 Invitation sent — waiting for the gigster to accept it.'}
          </p>
           <div className="grid grid-cols-[1fr_1.35fr] gap-2">
             <Button
               variant="destructive"
               className="h-10 px-3 text-xs font-bold whitespace-nowrap sm:text-sm"
               onClick={() => setConfirmDecline(true)}
               disabled={declining}
             >
               <X className="size-4 shrink-0" />
               {isOffered ? 'Cancel Offer' : 'Cancel Invite'}
             </Button>
             <Button
               className="h-10 px-3 text-xs font-bold whitespace-nowrap sm:text-sm bg-muted text-muted-foreground"
               disabled
             >
               <Lock className="size-4 shrink-0" />
                Screen
             </Button>
           </div>
        </div>
      ) : app.status === 'PENDING' && job.status === 'OPEN' ? (
        <>
          <p className="text-xs text-muted-foreground">
             🔒 Screen this applicant to unlock chat &amp; contact details
          </p>
          <div className="grid grid-cols-[1fr_1.35fr] gap-2">
            <Button
              variant="destructive"
              className="h-10 px-3 text-xs font-bold whitespace-nowrap sm:text-sm"
              onClick={() => setConfirmDecline(true)}
              disabled={declining || screening}
            >
              <X className="size-4 shrink-0" />
              Reject
            </Button>
            <Button
              className="h-10 px-3 text-xs font-bold whitespace-nowrap sm:text-sm"
              onClick={() => setConfirmScreen(true)}
              disabled={screening || declining}
            >
              {screening ? (
                <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <UserCheck className="size-4 shrink-0" aria-hidden="true" />
              )}
               Screen
            </Button>
          </div>
        </>
      ) : null}

      {isScreening ? (
        <div className="grid grid-cols-[1fr_1.35fr] gap-2">
          <Button
            variant="destructive"
            className="h-10 px-3 text-xs font-bold whitespace-nowrap sm:text-sm"
            onClick={() => setConfirmDecline(true)}
            disabled={declining || accepting}
          >
            <X className="size-4 shrink-0" />
            Reject
          </Button>
          <Button
            className="h-10 bg-success px-3 text-xs font-bold whitespace-nowrap hover:bg-success/90 sm:text-sm"
            onClick={accept}
            disabled={accepting || declining}
          >
            {accepting ? (
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <UserCheck className="size-4 shrink-0" aria-hidden="true" />
            )}
            Send Offer
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDecline}
        onOpenChange={setConfirmDecline}
        intent="destructive"
        title={isInvited ? `Cancel invitation to ${app.applicant.fullName.split(' ')[0]}?` : `Reject ${app.applicant.fullName.split(' ')[0]}'s pitch?`}
        description={isInvited
          ? 'They will be notified that the invitation has been cancelled.'
          : 'They will be notified and removed from your active applicants for this gig.'}
        confirmLabel={isInvited ? 'Cancel invitation' : 'Reject applicant'}
        cancelLabel={isInvited ? 'Keep invitation' : 'Keep for now'}
        loading={declining}
        onConfirm={decline}
      />

      {confirmScreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card p-5">
            <>
              <p className="text-sm font-semibold">
                Screen {app.applicant.fullName}? This unlocks direct messaging and contact details so you can interview them before accepting.
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setConfirmScreen(false)}>Cancel</Button>
                <Button className="flex-1" onClick={confirmScreenFn} disabled={screening}>Confirm &amp; Screen</Button>
              </div>
            </>
          </div>
        </div>
      )}
    </div>
  )
}

function AppliedTab() {
  const { data, isLoading } = useMyApplications()
  const refreshAll = useRefreshAll()
  const navigate = useNavigate()
  const [cancelTarget, setCancelTarget] = useState<ApplicationDTO | null>(null)
  const [reportTarget, setReportTarget] = useState<ApplicationDTO | null>(null)
  const [reporting, setReporting] = useState(false)
  const [cancellingId, setCancellingId] = useState<number | null>(null)
  const [responding, setResponding] = useState<{ id: number; accept: boolean } | null>(null)
  const [filter, setFilter] = useState<'ALL' | ApplicationStatus>('ALL')
  const apps = (data?.content ?? []).filter((application) =>
    application.job?.visibility !== 'DIRECT' || application.job?.sourceType !== 'SERVICE',
  )
  const filteredApps =
    filter === 'ALL'
      ? apps
      : filter === 'PENDING'
        ? apps.filter((a) => a.status === 'PENDING' || a.status === 'INVITED')
        : apps.filter((a) => a.status === filter)
  const cancelTargetTitle = useMemo(() => cancelTarget?.job?.title ?? 'this gig', [cancelTarget])
  const isWithdrawing = cancelTarget?.status === 'ACCEPTED'

  useCrossTabRevalidation(refreshAll)

  if (isLoading) return <Loading />
  if (apps.length === 0) {
    return <Empty title="No pitches sent yet" body="Find a gig nearby and send your first pitch." cta="Explore gigs" to="/explore" />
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
              {app.quoteAmount ? (
                <p className="text-xs font-semibold text-muted-foreground">
                  {`Your price: ${formatPay(app.quoteAmount, app.job?.compensationType ?? 'FIXED')}`}
                </p>
              ) : null}
               {(app.status === 'SCREENING' || app.status === 'ACCEPTED') && app.posterContact && app.job ? (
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
                       ? 'Accept the offer to take the gig and unlock verified contact details.'
                       : 'Accept the invitation and your application goes to their screening.'}
                   </p>
                 </>
               ) : app.status === 'PENDING' ? (
                 <p className="text-xs text-muted-foreground">🔒 Messaging & contact details unlock once the client screens or accepts your application.</p>
               ) : null}
               <div className="flex flex-col gap-2">
                 {app.status === 'INVITED' || app.status === 'OFFERED' ? (
                   <div className="grid w-full grid-cols-2 gap-2">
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
                   </div>
                 ) : null}
{app.status === 'SCREENING' || app.status === 'ACCEPTED' ? (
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
                          {app.status === 'ACCEPTED' ? 'Withdraw from Gig' : 'Cancel'}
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
                      Cancel
                    </Button>
                  )}
                </div>
            </article>
          </li>
        ))}
      </ul>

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
        title={isWithdrawing ? 'Withdraw from gig?' : 'Cancel your application?'}
        description={isWithdrawing
          ? `Withdrawing from "${cancelTargetTitle}" will reopen the gig for other applicants and notify the client. Your application will be cancelled.`
          : `Your pitch for "${cancelTargetTitle}" will be withdrawn. You can apply again later if the gig is still open.`}
        confirmLabel={isWithdrawing ? 'Withdraw from gig' : 'Cancel application'}
        cancelLabel="Keep application"
        loading={cancellingId != null}
        onConfirm={cancel}
      />
    </div>
  )
}

function DirectRequestsTab({ providerId }: { providerId: number }) {
  const { data, isLoading, error } = useMyApplications()
  const refreshAll = useRefreshAll()
  const [responding, setResponding] = useState<{ id: number; accept: boolean } | null>(null)
  const requests = (data?.content ?? []).filter((application) =>
    application.job?.sourceType === 'SERVICE'
    && application.job.visibility === 'DIRECT'
    && application.job.targetProviderId === providerId,
  )

  async function respond(application: ApplicationDTO, accept: boolean) {
    setResponding({ id: application.id, accept })
    try {
      await api.applications.respondToInvitation(application.id, accept)
      toast.success(accept ? 'Service request accepted' : 'Service request declined')
      await refreshAll()
    } catch (error) {
      toast.error(accept ? 'Could not accept request' : 'Could not decline request', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setResponding(null)
    }
  }

  if (isLoading) return <Loading />
  if (error) {
    return <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{error.message}</p>
  }
  if (requests.length === 0) {
    return <Empty title="No direct requests yet" body="Clients who book your service packages will appear here." cta="Explore services" to="/explore" />
  }

  return (
    <ul className="flex flex-col gap-3 px-4 pt-4 pb-6">
      {requests.map((application) => {
        const job = application.job
        if (!job) return null
        return (
          <li key={application.id}>
            <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/jobs/${job.id}`} className="font-bold hover:text-[var(--accent-ink)]">{job.title}</Link>
                  <p className="mt-1 text-xs text-muted-foreground">{job.barangay}, {job.city}</p>
                </div>
                <ApplicationStatusBadge status={application.status} />
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">Service rate</span>
                <strong>{formatPay(job.serviceFee ?? job.amount, job.compensationType)}</strong>
              </div>
              {job.orderItems?.length ? (
                <ul className="rounded-xl bg-secondary p-3 text-xs">
                  {job.orderItems.map((item) => <li key={item.productId}>{item.productName} · ₱{item.unitPrice.toFixed(2)}</li>)}
                </ul>
              ) : null}
              {application.status === 'INVITED' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="destructive" onClick={() => void respond(application, false)} disabled={responding?.id === application.id}>
                    {responding?.id === application.id && !responding.accept ? <Loader2 className="animate-spin" aria-hidden="true" /> : <X aria-hidden="true" />}
                    Decline
                  </Button>
                  <Button onClick={() => void respond(application, true)} disabled={responding?.id === application.id}>
                    {responding?.id === application.id && responding.accept ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                    Accept
                  </Button>
                </div>
              ) : null}
              {application.status === 'ACCEPTED' || application.status === 'SCREENING' ? (
                <Link to={`/messages/${application.id}`} className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
                  <MessageCircle aria-hidden="true" /> Message client
                </Link>
              ) : null}
            </article>
          </li>
        )
      })}
    </ul>
  )
}
