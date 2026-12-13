import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Loader2, Lock, MapPin, MessageCircle, UserCheck, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ApplicationStatusBadge, SkillTag, VerifiedBadge } from '@/components/badges'
import { ContactBar } from '@/components/contact-bar'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { OfferNegotiationPanel, isNegotiating } from '@/components/offer-negotiation'
import { RatingInline } from '@/components/rating'
import { UserAvatar } from '@/components/user-avatar'
import { useRefreshAll, CHAT_THREADS_KEY } from '@/hooks/use-api'
import { canChat } from '@/lib/application-access'
import { useAuth } from '@/lib/auth'
import { CATEGORY_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { ApplicationDTO, ChatThreadDTO, JobPostDTO } from '@/types'

/** One pitch on a gig the viewer posted, with the screen, offer and reject actions. */
export function ApplicantRow({ app, job, locked = false }: { app: ApplicationDTO; job: JobPostDTO; locked?: boolean }) {
  const refreshAll = useRefreshAll()
  const navigate = useNavigate()
  const { mutate: globalMutate } = useSWRConfig()
  const { user } = useAuth()
  const [screening, setScreening] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [declining, setDeclining] = useState(false)
  const [confirmDecline, setConfirmDecline] = useState(false)
  const [confirmScreen, setConfirmScreen] = useState(false)
  const isInvited = app.status === 'INVITED'
  const isOffered = app.status === 'OFFERED'
  // A direct gigster booking: the gigster may counter the booker's price while the application is INVITED.
  const isGigsterBooking = isInvited && job.targetGigsterId != null
  const isScreening = app.status === 'SCREENING'
  const isAccepted = app.status === 'ACCEPTED'
  const contactUnlocked = isAccepted
  const messagingUnlocked = canChat(app.status)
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
     description: 'You can now message this applicant. Contact numbers show once you both accept.',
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
      {(app.status === 'PENDING' || app.status === 'SCREENING' || isGigsterBooking) && job.status === 'OPEN' ? (
        <OfferNegotiationPanel
          app={app}
          viewer="POSTER"
          budget={job.amount}
          compensationType={job.compensationType}
          booking={isGigsterBooking}
          fixedPrice={isGigsterBooking && !job.isNegotiable}
          readOnly={locked && !isGigsterBooking}
          onChanged={refreshAll}
        />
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
       {locked ? null : messagingUnlocked ? (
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
             🔒 Screen this applicant to unlock chat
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

      {isScreening && isNegotiating(app) ? (
        // Counter Offer in the price box replaces Send Offer while a price is on the table.
        <Button
          variant="destructive"
          className="h-10 w-full px-3 text-xs font-bold sm:text-sm"
          onClick={() => setConfirmDecline(true)}
          disabled={declining}
        >
          <X className="size-4 shrink-0" />
          Reject
        </Button>
      ) : isScreening ? (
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
                Screen {app.applicant.fullName}? This unlocks direct messaging so you can interview them before accepting. Contact numbers and the exact place show once you both accept.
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
