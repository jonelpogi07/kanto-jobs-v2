import { useCallback, useRef, useState } from 'react'
import { canChat, contactShared } from '@/lib/application-access'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  HelpCircle,
  Hourglass,
  Landmark,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  Users,
  X,
} from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Button } from '@/components/ui/button'
import { PhotoLightbox, type LightboxItem } from '@/components/photo-lightbox'
import { toast } from 'sonner'
import { ApplicationStatusBadge, JobStatusBadge, NegotiableBadge, PaymentPill, UrgencyBadge, VerifiedBadge } from '@/components/badges'
import { ContactBar } from '@/components/contact-bar'
import { APPLY_TO_GIG_TUTORIAL_STEPS, FeatureTutorialModal, hasSeenTutorial } from '@/components/feature-tutorial-modal'
import { PitchSheet } from '@/components/pitch-sheet'
import { ReportListingButton } from '@/components/listing-report-button'
import { RatingInline } from '@/components/rating'
import { loginHref } from '@/components/require-auth'
import { UserAvatar } from '@/components/user-avatar'
import { useJob, useMyApplications, useRefreshAll, useServiceProvider, useMyJobReview, useMerchantOrder } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { cleanTricycleTitle, pinHeadline, pinSubline, tripDistanceLabel } from '@/lib/tricycle-place'
import { CATEGORY_LABELS, COMPENSATION_TYPE_LABELS, TRICYCLE_MODE_LABELS, formatPay, formatSchedule, timeAgo } from '@/lib/format'
import { RouteMap } from '@/components/tricycle/route-map'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { JobStatus } from '@/types'
import { useJobDocumentTitle } from '@/hooks/use-document-title'
import { useGoBack } from '@/hooks/use-go-back'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { RatingModal } from '@/components/rating-modal'
import type { UserSummaryDTO } from '@/types'

export function JobDetailsPage() {
  const { id } = useParams()
  const jobId = Number(id)
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: job, isLoading, error } = useJob(jobId)
  const { data: myApps } = useMyApplications()
  const { data: targetProvider } = useServiceProvider(job?.targetProviderId ?? null)
  const refreshAll = useRefreshAll()
  const { data: order, mutate: mutateOrder } = useMerchantOrder(job?.merchantOrderId ?? null)
  const [orderBusy, setOrderBusy] = useState(false)
  const isAdmin = user?.role === 'ADMIN'
  const [pitchOpen, setPitchOpen] = useState(false)
  const [showApplyTutorial, setShowApplyTutorial] = useState(false)
  const pendingPitchAfterTutorial = useRef(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [responding, setResponding] = useState<'accept' | 'decline' | null>(null)
  const [ratingOpen, setRatingOpen] = useState(false)
  const { data: myReview } = useMyJobReview(job?.status === 'COMPLETED' ? job.id : undefined)
  const hasRatedByMe = !!myReview

  useJobDocumentTitle(job?.title ?? null, isLoading)
  const goBack = useGoBack('/explore')

  async function respondToInvitation(applicationId: number, accept: boolean) {
    if (isAdmin) {
      navigate('/admin', { replace: true })
      return
    }

    setResponding(accept ? 'accept' : 'decline')
    try {
      await api.applications.respondToInvitation(applicationId, accept)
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

  const closeLightbox = useCallback(() => setLightbox(null), [])

  function handleApply() {
    if (isAdmin) {
      navigate('/admin', { replace: true })
      return
    }

    if (hasSeenTutorial('apply-to-gig')) {
      setPitchOpen(true)
      return
    }

    pendingPitchAfterTutorial.current = true
    setShowApplyTutorial(true)
  }

  function handleApplyTutorialDismiss() {
    if (!pendingPitchAfterTutorial.current) return
    pendingPitchAfterTutorial.current = false
    setShowApplyTutorial(false)
    setPitchOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="sr-only">Loading gig</span>
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        <p className="text-lg font-bold">Gig not found</p>
        <p className="text-sm text-muted-foreground">It may have been removed or filled already.</p>
        <Link to="/explore" className={buttonVariants({ variant: 'outline' })}>
          Back to Explore
        </Link>
      </div>
    )
  }

  const isOwner = user?.id === job.poster.id
  const isDirectService = job.sourceType === 'SERVICE' && job.visibility === 'DIRECT'
  const myApplication = isAdmin ? undefined : myApps?.content.find(
    (a) => a.jobId === job.id && a.status !== 'CANCELLED'
  )

  // Move counterparty after myApplication so it can reference it
  const counterparty: UserSummaryDTO = (!isOwner ? job.poster : myApplication?.applicant) ?? job?.poster ?? { id: 0, fullName: '', avatarUrl: null, ratingAverage: 0, ratingCount: 0, completedGigs: 0, firstName: '', lastName: '', barangay: '', city: '', phoneVerified: false }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] shrink-0 items-center justify-between gap-2 pt-[env(safe-area-inset-top)] border-b border-border/80 bg-background px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="icon-lg" onClick={goBack} aria-label="Back">
            <ArrowLeft aria-hidden="true" />
            <span className="sr-only">Back</span>
          </Button>
          <span className="truncate text-sm font-semibold">
            {job.tricycleMode ? TRICYCLE_MODE_LABELS[job.tricycleMode] : CATEGORY_LABELS[job.category]}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <GigCoinBadge />
          {user && !isAdmin && !isOwner ? (
            <FeatureTutorialModal
              tutorialId="apply-to-gig"
              title="Apply to Gig"
              description="A quick guide to applying and tracking your pitch."
              steps={APPLY_TO_GIG_TUTORIAL_STEPS}
              autoShow={showApplyTutorial}
              onDismiss={handleApplyTutorialDismiss}
              triggerLabel=""
              triggerAriaLabel="How applying to a gig works"
              triggerIcon={HelpCircle}
              triggerClassName="size-12 rounded-full border border-border bg-card p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
            />
          ) : null}
        </div>
      </header>

      <article className="flex flex-col gap-6 px-4 pt-4 pb-8">
        <div className="flex flex-col gap-3 relative">
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge timing={job.timing} />
            {job.status !== 'OPEN' ? <JobStatusBadge status={job.status} /> : null}
            <span className="text-xs text-muted-foreground">{`Posted ${timeAgo(job.createdAt)}`}</span>
          </div>
          <h1 className="text-balance text-2xl leading-tight font-extrabold">{job.tricycleMode ? cleanTricycleTitle(job.title) : job.title}</h1>
          <div className="flex items-end justify-between gap-3 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
            <div>
              <p className="text-xs font-semibold text-[var(--accent-ink)] dark:text-[var(--accent-ink)]">
                {job.sourceType === 'MERCHANT' ? 'Runner fee offered' : isDirectService ? 'Service rate' : COMPENSATION_TYPE_LABELS[job.compensationType]}
              </p>
              <p className="text-3xl font-extrabold text-[var(--accent-ink)]">{formatPay(job.amount, job.compensationType)}</p>
              {job.isNegotiable && <NegotiableBadge className="mt-2" />}
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-[11px] font-medium text-[var(--accent-ink)] dark:text-[var(--accent-ink)]">Paid via</span>
              <div className="flex gap-1">
                {job.paymentMethods.map((m) => (
                  <PaymentPill key={m} method={m} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {isDirectService ? (
          <p className="w-fit rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-ink)]">
            Private booking for {targetProvider?.name ?? 'the selected service provider'}
          </p>
        ) : null}

        {job.sourceType === 'MERCHANT' ? (
          <section aria-labelledby="order-items-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h2 id="order-items-heading" className="text-sm font-bold">Order items</h2>
            <ul className="space-y-2 text-sm">
              {(job.orderItems ?? []).map((item) => (
                <li key={item.productId} className="flex items-start justify-between gap-3">
                  <span>{item.quantity} × {item.productName}{item.notes ? <span className="block text-xs text-muted-foreground">{item.notes}</span> : null}</span>
                  <span className="shrink-0 font-semibold">₱{(item.quantity * item.unitPrice).toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-border pt-2 text-sm">
              <p className="flex justify-between"><span>Estimated item cost</span><strong>₱{(job.itemSubtotal ?? 0).toFixed(2)}</strong></p>
              <p className="flex justify-between"><span>Runner fee offered</span><strong>₱{(job.serviceFee ?? job.amount).toFixed(2)}</strong></p>
            </div>
          </section>
        ) : null}

        {isDirectService ? (
          <section aria-labelledby="service-packages-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
            <h2 id="service-packages-heading" className="text-sm font-bold">Selected service packages</h2>
            <ul className="space-y-2 text-sm">
              {(job.orderItems ?? []).map((item) => (
                <li key={item.productId} className="flex justify-between gap-3">
                  <span>{item.productName}</span><strong className="shrink-0">₱{item.unitPrice.toFixed(2)}</strong>
                </li>
              ))}
            </ul>
            <p className="flex justify-between border-t border-border pt-2 text-sm font-bold">
              <span>Total service rate</span><span>₱{(job.serviceFee ?? job.amount).toFixed(2)}</span>
            </p>
          </section>
        ) : null}

        {job.pickup || job.dropoff ? (
          <section aria-labelledby="route-heading" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
            <h2 id="route-heading" className="text-sm font-bold">Route</h2>
            {job.pickup && job.dropoff ? <RouteMap pickup={job.pickup} dropoff={job.dropoff} /> : null}
            {job.pickup ? (
              <p className="flex items-start gap-2 text-sm">
                <span className="mt-1 size-[11px] shrink-0 rounded-full border-2 border-[var(--accent-ink)] bg-card" aria-hidden="true" />
                <span>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Pickup</span>
                  {pinHeadline(job.pickup, 'pickup')}
                  {pinSubline(job.pickup) ? <span className="block text-xs text-muted-foreground">{pinSubline(job.pickup)}</span> : null}
                </span>
              </p>
            ) : null}
            {job.dropoff ? (
              <p className="flex items-start gap-2 text-sm">
                <span className="mt-1 size-[11px] shrink-0 rounded-full bg-success-ink" aria-hidden="true" />
                <span>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Drop-off</span>
                  {pinHeadline(job.dropoff, 'dropoff')}
                  {pinSubline(job.dropoff) ? <span className="block text-xs text-muted-foreground">{pinSubline(job.dropoff)}</span> : null}
                </span>
              </p>
            ) : null}
            {job.pickup && job.dropoff ? (
              <p className="text-sm font-semibold">↔ {tripDistanceLabel(job.pickup, job.dropoff)}</p>
            ) : null}
          </section>
        ) : null}

        {/* The server sends the venue only to the poster, an admin, the booked worker and the accepted applicant. */}
        {!job.tricycleMode && job.location ? (
          <section aria-labelledby="venue-heading" className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
            <h2 id="venue-heading" className="text-sm font-bold">Where the work happens</h2>
            <RouteMap pickup={job.location} />
          </section>
        ) : null}

        <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-card p-4">
          <InfoRow icon={CalendarDays} label="Schedule" value={formatSchedule(job)} />
          {job.estimatedDuration ? <InfoRow icon={Hourglass} label="Est. duration" value={job.estimatedDuration} /> : null}
          <InfoRow
            icon={MapPin}
            label="Location"
            value={`${job.barangay}, ${job.city}`}
          />
          {job.landmark ? <InfoRow icon={Landmark} label="Landmark" value={job.landmark} /> : null}
          {job.visibility === 'DIRECT' ? (
            <InfoRow icon={Users} label="Booking" value="Booking request sent" />
          ) : (
            // The count also holds gigsters the poster invited, who may not have pitched yet.
            <InfoRow icon={Users} label="Applicants" value={`${job.applicantCount} interested`} />
          )}
        </dl>

        <section aria-labelledby="desc-heading" className="flex flex-col gap-2">
          <h2 id="desc-heading" className="text-sm font-bold">
            About the gig
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/90">{job.description}</p>
        </section>

        {job.images.length > 0 && (
          <section aria-labelledby="photos-heading" className="flex flex-col gap-3">
            <h2 id="photos-heading" className="text-sm font-bold">Gig photos</h2>
            <div className="grid grid-cols-2 gap-3 w-full" role="region" aria-label="Gig photos">
              {job.images.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`Gig photo ${i + 1}`}
                  onClick={() => setLightbox(i)}
                  className="cursor-pointer aspect-square w-full rounded-xl object-cover border border-border bg-secondary"
                />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="poster-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <h2 id="poster-heading" className="text-xs font-semibold text-muted-foreground">
            Posted by
          </h2>
          <div className="flex items-center gap-3">
            <UserAvatar user={job.poster} className="size-12 text-base" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{job.poster.fullName}</p>
              <p className="truncate text-xs text-muted-foreground">{`${job.poster.barangay}, ${job.poster.city}`}</p>
              <RatingInline average={job.poster.ratingAverage} count={job.poster.ratingCount} className="mt-0.5" />
            </div>
          </div>
          {job.poster.phoneVerified ? (
            <p className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
              <VerifiedBadge />
              Mobile number confirmed via OTP
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">This poster has not verified their phone yet.</p>
          )}
        </section>

        {myApplication ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4" aria-label="Your pitch">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Your pitch</h2>
              <ApplicationStatusBadge status={myApplication.status} />
            </div>
            <p className="text-sm text-muted-foreground italic">{`"${myApplication.pitch}"`}</p>
            {myApplication.quoteAmount ? (
              <p className="text-xs font-semibold text-muted-foreground">
                {`Your price: ${formatPay(myApplication.quoteAmount, job.compensationType)}`}
              </p>
            ) : null}
            {myApplication.status === 'INVITED' || myApplication.status === 'OFFERED' ? (
              <p className="rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
                {myApplication.status === 'OFFERED'
                  ? 'The client offered you this gig.'
                  : 'The client invited you to apply.'}
              </p>
            ) : null}
            {contactShared(myApplication.status) && myApplication.posterContact ? (
              <ContactBar contact={myApplication.posterContact} name={job.poster.fullName} />
            ) : (
              <p className="text-xs text-muted-foreground">
                {myApplication.status === 'OFFERED'
                  ? 'Accept the offer to take this gig. Contact numbers and the exact place show once you both accept.'
                  : myApplication.status === 'INVITED'
                    ? 'Accept the invitation to go through the client\u2019s screening.'
                    : myApplication.status === 'SCREENING'
                      ? 'You can message the client. Contact numbers and the exact place show once you both accept.'
                      : 'Messaging unlocks when the client screens you. Contact numbers and the exact place show once you both accept.'}
              </p>
            )}
            {myApplication.status === 'INVITED' || myApplication.status === 'OFFERED' ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="destructive"
                  className="h-10 font-bold"
                  onClick={() => respondToInvitation(myApplication.id, false)}
                  disabled={responding !== null}
                >
                  {responding === 'decline' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <X className="size-4" />}
                  Decline
                </Button>
                <Button
                  className="h-10 font-bold"
                  onClick={() => respondToInvitation(myApplication.id, true)}
                  disabled={responding !== null}
                >
                  {responding === 'accept' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                  {myApplication.status === 'OFFERED' ? 'Accept Offer' : 'Accept Invitation'}
                </Button>
              </div>
            ) : null}
            {canChat(myApplication.status) ? (
              <Link
                to={`/messages/${myApplication.id}`}
                className={cn(buttonVariants({ variant: 'outline' }), 'h-10 w-full font-bold')}
              >
                <MessageCircle aria-hidden="true" />
                {`Message ${job.poster.fullName.split(' ')[0]}`}
              </Link>
            ) : null}
          </section>
        ) : null}
        {order && !isOwner && myApplication?.status === 'ACCEPTED' && (order.status === 'PREPARING' || order.status === 'OUT_FOR_DELIVERY') ? (
          <Button
            disabled={orderBusy}
            onClick={async () => {
              setOrderBusy(true)
              try {
                if (order.status === 'PREPARING') await api.merchantOrders.pickedUp(order.id)
                else await api.jobs.complete(job.id)
                await Promise.all([mutateOrder(), refreshAll()])
              } catch (cause) {
                toast.error('Could not update the order', { description: cause instanceof Error ? cause.message : 'Please try again.' })
              } finally {
                setOrderBusy(false)
              }
            }}
          >
            {order.status === 'PREPARING' ? 'Picked up' : 'Delivered'}
          </Button>
        ) : null}
        <div className="flex flex-col gap-2 pt-1">
          <GigAction
            isAdmin={isAdmin}
            isOwner={isOwner}
            isGuest={!user}
            jobOpen={job.status === 'OPEN'}
            jobStatus={job.status}
            applied={Boolean(myApplication)}
            invited={myApplication?.status === 'INVITED'}
            jobId={job.id}
            onApply={handleApply}
            hasRatedByMe={hasRatedByMe}
            onOpenRating={() => setRatingOpen(true)}
          />
        </div>
        {!isOwner && !isAdmin ? <ReportListingButton kind="GIG" targetId={job.id} title={job.title} /> : null}
      </article>

      <PitchSheet job={job} open={pitchOpen && !isAdmin} onOpenChange={setPitchOpen} />

      {job?.status === 'COMPLETED' && user && (
        (isOwner && !hasRatedByMe) || (!isOwner && myApplication && myApplication.status === 'ACCEPTED') ? (
          <RatingModal
            job={job}
            counterparty={counterparty}
            open={ratingOpen}
            onOpenChange={setRatingOpen}
            hasRatedByMe={hasRatedByMe}
            myReview={myReview ?? null}
          />
        ) : null
      )}

      <PhotoLightbox
        items={job.images.map<LightboxItem>((src, i) => ({ src, name: `Gig photo ${i + 1}`, isImage: true }))}
        index={lightbox}
        onClose={closeLightbox}
        onIndexChange={setLightbox}
      />
    </>
  )
}

function GigAction({
  isAdmin,
  isOwner,
  isGuest,
  jobOpen,
  jobStatus,
  applied,
  invited,
  jobId,
  onApply,
  hasRatedByMe,
  onOpenRating,
}: {
  isAdmin: boolean
  isOwner: boolean
  isGuest: boolean
  jobOpen: boolean
  jobStatus: JobStatus
  applied: boolean
  invited: boolean
  jobId: number
  onApply: () => void
  hasRatedByMe: boolean
  onOpenRating: () => void
}) {
  const big = 'h-12 w-full text-base font-bold'
  if (isAdmin) {
    return (
      <Button className={big} onClick={onApply}>
        Return to Admin
      </Button>
    )
  }
  if (isOwner && jobStatus === 'OPEN') {
    return (
      <Link to={`/jobs/${jobId}/edit`} className={cn(buttonVariants({ variant: 'outline' }), big)}>
        Edit gig
      </Link>
    )
  }
  if (applied) {
    return (
      <Button disabled variant="secondary" className={big}>
        <CheckCircle2 aria-hidden="true" />
        {invited ? 'Invitation received' : 'Pitch sent'}
      </Button>
    )
  }
  if (!jobOpen) {
    if (jobStatus === 'COMPLETED' && applied) {
      return (
        <Button variant="outline" className={big} onClick={onOpenRating}>
          <CheckCircle2 aria-hidden="true" />
          {hasRatedByMe ? 'Edit Your Rating' : 'Rate this Gig'}
        </Button>
      )
    }
    return (
      <Button disabled variant="secondary" className={big}>
        <Clock aria-hidden="true" />
        No longer accepting pitches
      </Button>
    )
  }
  if (isGuest) {
    return (
      <Link to={loginHref(`/jobs/${jobId}`)} className={cn(buttonVariants(), big)}>
        Log in to send a pitch
      </Link>
    )
  }
  return (
    <Button className={big} onClick={onApply}>
      <Send aria-hidden="true" />
      Apply / Send Pitch
    </Button>
  )
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[var(--accent-ink)]">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
        <dd className="text-sm font-semibold text-pretty">{value}</dd>
      </div>
    </div>
  )
}
