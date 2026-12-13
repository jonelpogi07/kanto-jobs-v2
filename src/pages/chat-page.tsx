import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useGoBack } from '@/hooks/use-go-back'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { ArrowLeft, AlertCircle, Loader2, MessageCircle, Send, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { ApplicationStatusBadge } from '@/components/badges'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { RequireAuth } from '@/components/require-auth'
import { UserAvatar } from '@/components/user-avatar'
import { AppealModal } from '@/components/appeal-modal'
import { CHAT_THREADS_KEY, useChatMessages, useChatThread, useChatThreads, useCrossTabRevalidation, useRefreshAll } from '@/hooks/use-api'
import { canChat, isStayThread as isStayThreadId } from '@/lib/application-access'
import { useAuth } from '@/lib/auth'
import { parseManilaDateTime } from '@/lib/date-time'
import { formatClock, formatDayLabel } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import { ApiError } from '@/services/token'
import type { AppealStatus, ChatMessageDTO, ChatThreadDTO } from '@/types'

const LOOKUP_TIMEOUT_MS = 10_000
const CLOSED_NOTE = 'This conversation closed 6 hours after it ended.'

export function ChatPage() {
  return (
    <RequireAuth title="Log in to chat">
      <ChatConversation />
    </RequireAuth>
  )
}

function ChatConversation() {
  const { threadId: raw } = useParams()
  const goBack = useGoBack('/messages')
  const { user } = useAuth()
  const parsedId = Number(raw)
  const { data: threads, isLoading: threadsLoading, mutate: mutateThreads } = useChatThreads()
  const { data: single, isLoading: singleLoading, mutate: mutateSingle } = useChatThread(Number.isFinite(parsedId) ? parsedId : null)
  // Inbox entry first (live unread count); the single-thread fetch covers closed threads the list omits.
  const thread = threads?.find((t) => t.id === parsedId) ?? single ?? null
  const [closedByServer, setClosedByServer] = useState(false)
  const { data: messages, mutate, isLoading: messagesLoading } = useChatMessages(thread?.id ?? null)
  const [checking, setChecking] = useState(false)
  const [threadExists, setThreadExists] = useState<boolean | null>(null)
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const { mutate: globalMutate } = useSWRConfig()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [appealOpen, setAppealOpen] = useState(false)
  const [appealReportId, setAppealReportId] = useState<number | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [dismissedSafetyNoticeKeys, setDismissedSafetyNoticeKeys] = useState<Set<string>>(() => new Set())
  const scrollRef = useRef<HTMLDivElement>(null)
  const count = messages?.length ?? 0
  const refreshAll = useRefreshAll()
  const appealedReportIds = useMemo(
    () => new Set((messages ?? []).filter((m) => m.type === 'appeal').map((m) => Number(messageData(m).reportId))),
    [messages],
  )

  const revalidateChat = useCallback(() => {
    void mutateThreads()
    if (thread?.id) void globalMutate(['/chat/threads/:id/messages', thread.id])
  }, [mutateThreads, globalMutate, thread?.id])
  useCrossTabRevalidation(revalidateChat)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count, thread?.id])

  useEffect(() => {
    if (!Number.isFinite(parsedId)) {
      setThreadExists(false)
      setLookupError('Invalid conversation.')
      return
    }
    if (thread) return
    if (threadsLoading || singleLoading) return

    let cancelled = false
    let settled = false

    const timer = setTimeout(() => {
      if (!cancelled && !settled && checking) {
        settled = true
        setChecking(false)
        setLookupError('The conversation is taking too long to load. Please try again.')
      }
    }, LOOKUP_TIMEOUT_MS)

    ;(async () => {
      try {
        setChecking(true)
        setLookupError(null)
        void mutateThreads()
        await api.chat.messages(parsedId)
        if (!cancelled) {
          settled = true
          clearTimeout(timer)
          setThreadExists(true)
          setChecking(false)
        }
      } catch (err) {
        if (!cancelled) {
          settled = true
          clearTimeout(timer)
          setChecking(false)
          setThreadExists(false)
          setLookupError(err instanceof Error ? err.message : 'Could not load the conversation.')
        }
      }
    })()

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [thread, threadsLoading, singleLoading, mutateThreads, parsedId, retryKey])

  useEffect(() => {
    if (threadExists === true && !thread) void mutateThreads()
  }, [threadExists, thread, mutateThreads])

  // Mark the open conversation as read so the unread badge clears.
  // Applies to both regular threads and System Notification threads (negative ids).
  useEffect(() => {
    if (!thread) return
    if (!messages?.length || thread.unreadCount <= 0) return
    const lastReadId = messages.reduce((max, m) => (m.id > max ? m.id : max), 0)
    if (lastReadId <= 0) return
    let cancelled = false
    // Optimistically clear the badge so it disappears immediately.
    void mutateThreads(
      (current: ChatThreadDTO[] | undefined) =>
        (current ?? []).map((t) => (t.id === thread.id ? { ...t, unreadCount: 0 } : t)),
      false,
    )
    void api.chat
      .markAsRead(thread.id, lastReadId)
      .then(() => {
        if (!cancelled) { void mutateThreads(); void mutateSingle() }
      })
      .catch(() => {
        if (!cancelled) { void mutateThreads(); void mutateSingle() }
      })
    return () => {
      cancelled = true
    }
  }, [thread, messages, mutateThreads, mutateSingle])

  const retry = () => {
    setLookupError(null)
    setThreadExists(null)
    setChecking(true)
    setRetryKey((k) => k + 1)
  }

  if ((threadsLoading && !threads) || (!thread && singleLoading)) {
    return (
      <div className="flex flex-1 items-center justify-center" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="sr-only">Loading conversation</span>
      </div>
    )
  }

  if (!thread) {
    if (checking || threadExists === null) {
      return (
        <div className="flex flex-1 items-center justify-center" role="status">
          <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="sr-only">Loading conversation</span>
        </div>
      )
    }
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
        {lookupError ? (
          <>
            <p className="text-lg font-bold">Could not load conversation</p>
            <p className="text-sm text-muted-foreground">{lookupError}</p>
            <div className="flex gap-2">
              <Button onClick={retry}>Retry</Button>
              <Link to="/messages" className="text-sm font-semibold text-[var(--accent-ink)] underline-offset-4 hover:underline">
                Back to inbox
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-lg font-bold">Conversation not found</p>
            <p className="text-sm text-muted-foreground">It may have been removed or is no longer available.</p>
            <Link to="/messages" className="text-sm font-semibold text-[var(--accent-ink)] underline-offset-4 hover:underline">
              Back to inbox
            </Link>
          </>
        )}
      </div>
    )
  }

  const isClosed = !!thread.closedAt || closedByServer
  const firstName = (thread.otherUser.fullName ?? '').split(' ')[0]

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!thread || !draft.trim() || sending) return
    setSending(true)
    try {
      const message = await api.chat.send(thread.id, { body: draft })
      await mutate((list) => [...(list ?? []), message], { revalidate: true })
      setDraft('')
      void globalMutate(CHAT_THREADS_KEY)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setClosedByServer(true)
        toast.error(err.message || CLOSED_NOTE)
        return
      }
      toast.error('Could not send message', {
        description: err instanceof Error ? err.message : 'Check your connection and try again.',
      })
    } finally {
      setSending(false)
    }
  }

  async function submitQuickReport(reason: string, note: string) {
    if (!thread || reporting) return
    setReporting(true)
    try {
      await api.chat.report(thread.id, { reason, note: note || undefined })
      toast.success('Report submitted', {
        description: 'Thank you. Our team will review the conversation.',
      })
      setReportOpen(false)
    } catch (err) {
      toast.error('Could not submit report', {
        description: err instanceof Error ? err.message : 'Please try again.',
      })
    } finally {
      setReporting(false)
    }
  }

  function handleReportAppeal(reportId: number) {
    setAppealReportId(reportId)
    setAppealOpen(true)
  }

  // Stay threads use ids at or below -2_000_000_000 and stay open for both sides.
  const isStayThread = isStayThreadId(thread.id)
  const isLocked = isStayThread ? false : !canChat(thread.applicationStatus)
  const isSystemThread = thread.id < 0 && !isStayThread
  const canQuickReport = !isSystemThread && !isStayThread && thread.otherUser.id !== user?.id
  const isAccepted = isStayThread || thread.applicationStatus === 'ACCEPTED' || thread.jobStatus === 'IN_PROGRESS'
  const safetyNoticeKey = `${thread.id}:${isAccepted ? 'accepted' : 'before-acceptance'}`
  const isSafetyNoticeDismissed = dismissedSafetyNoticeKeys.has(safetyNoticeKey)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="z-10 flex shrink-0 flex-col border-b border-border bg-background">
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 px-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button variant="ghost" size="icon-lg" onClick={goBack}>
              <ArrowLeft aria-hidden="true" />
              <span className="sr-only">Back</span>
            </Button>
            {isSystemThread ? (
              <>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-soft text-warning-ink">
                  <AlertCircle className="size-5" aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-bold">
                  {thread.jobTitle ? `Dispute · ${thread.jobTitle}` : 'Dispute'}
                </p>
              </>
            ) : (
              <>
                <UserAvatar user={thread.otherUser} className="size-9" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{thread.otherUser.fullName?.trim() || 'System Notification'}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {thread.otherUser.phoneVerified ? 'Phone verified' : 'Kanto-Jobs member'}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-1 text-[10px] font-bold text-success-ink">
                  <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden="true" />
                  Live
                </span>
              </>
            )}
            {canQuickReport ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Quick Report"
                title="Quick Report"
                className="shrink-0 text-warning-ink hover:bg-warning-soft"
                onClick={() => setReportOpen(true)}
              >
                <ShieldAlert aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </header>

        <div className="flex items-center gap-2 px-4 pb-2">
          {isStayThread ? (
            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-ink)]">
              Stay
            </span>
          ) : (
            <ApplicationStatusBadge status={thread.applicationStatus} />
          )}
          {isStayThread || thread.jobId == null ? (
            <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">{thread.jobTitle}</span>
          ) : (
            <Link
              to={`/jobs/${thread.jobId}`}
              className="min-w-0 truncate text-xs font-medium text-muted-foreground hover:text-[var(--accent-ink)]"
            >
              {thread.jobTitle}
            </Link>
          )}
        </div>

        {!isSystemThread && !isSafetyNoticeDismissed ? (
          <div
            role="note"
            aria-label="Safety and privacy notice"
            className="mx-4 mb-3 rounded-2xl border border-warning-border bg-warning-soft px-3 py-2.5 text-xs text-foreground shadow-card"
          >
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="leading-relaxed">
                  {isAccepted
                    ? 'Gig accepted — verified contact details are now shared. Keep agreements and updates in Kanto-Jobs for dispute protection.'
                    : 'Safety tip: Keep chats here for now. Once a gig is accepted, Kanto-Jobs automatically shares your contact details with your match—any personal info shared before acceptance is at your own discretion.'}
                </p>
                {!isAccepted ? (
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    Personal information you choose to share before acceptance is outside Kanto-Jobs&apos; responsibility.
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Dismiss safety notice"
                className="-mr-1 -mt-1 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() =>
                  setDismissedSafetyNoticeKeys((current) => new Set(current).add(safetyNoticeKey))
                }
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div ref={scrollRef} className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {isLocked && !isSystemThread ? (
          <div className="mb-4 rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-xs font-medium text-warning-ink">
            {thread.applicationStatus === 'INVITED'
              ? 'Review this invitation in Explore → Gigs → Applied to accept or decline it.'
              : user && user.id === thread.posterId
              ? 'Unlock screening for this gig in Explore → Gigs → Posted to message applicants. The fee is charged once per gig.'
              : 'Waiting for the client to screen your application to unlock messaging.'}
          </div>
        ) : null}
        {messagesLoading && !messages ? (
          <div className="flex justify-center py-12" role="status">
            <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="sr-only">Loading messages</span>
          </div>
        ) : !messages?.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-[var(--accent-ink)]">
              <MessageCircle className="size-6" aria-hidden="true" />
            </span>
            <p className="font-semibold">Start the conversation</p>
            <p className="text-sm text-muted-foreground">
              {`Coordinate the details of "${thread.jobTitle}" with ${firstName}.`}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {messages.map((message, index) => {
              const day = formatDayLabel(message.createdAt)
              const showDay = index === 0 || formatDayLabel(messages[index - 1].createdAt) !== day
              return (
                <li key={message.id}>
                  {showDay ? <DayDivider label={day} /> : null}
                  {message.type === 'marker' ? (
                    <p className="mx-auto w-fit max-w-[85%] rounded-full border border-border bg-secondary/60 px-3 py-1 text-center text-xs text-muted-foreground">
                      {message.body}
                    </p>
                  ) : message.type === 'report' ? (
                    <ReportNotice
                      key={message.id}
                      message={message}
                      thread={thread}
                      me={user?.id ?? -1}
                      onAppeal={handleReportAppeal}
                      appealed={appealedReportIds.has(Number(messageData(message).reportId))}
                     />
                   ) : message.type === 'appeal' ? (
                    Number(messageData(message).appellantId) === (user?.id ?? -1) ? (
                      <AppealNotice key={message.id} message={message} />
                    ) : (
                      <SystemNotice key={message.id} message={{ ...message, body: 'An appeal was filed within the 24-hour window. An admin will review both sides before finalizing any GigCoin refund.' }} />
                    )
                  ) : message.type === 'system' ? (
                    <SystemNotice key={message.id} message={message} />
                  ) : (
                    <Bubble message={message} mine={message.senderId === user?.id} />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

       {isSystemThread ? (
         <div className="shrink-0 border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground">
           System notifications are automated. Use the Appeal button above if you need to dispute a report.
         </div>
       ) : isClosed ? (
         <div className="shrink-0 border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground">
           {CLOSED_NOTE}
         </div>
       ) : (
       <form
         onSubmit={submit}
         className="shrink-0 border-t border-border bg-card px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
       >
         <div className="flex items-center gap-2">
           <Input
             value={draft}
             onChange={(e) => setDraft(e.target.value)}
             placeholder={`Message ${firstName}...`}
             aria-label="Message"
             autoComplete="off"
             disabled={isLocked}
             className="h-11 flex-1 rounded-full border-transparent bg-secondary px-4 text-base focus-visible:border-ring disabled:opacity-50"
           />
           <Button
             type="submit"
             size="icon-lg"
             className="size-11 shrink-0 rounded-full"
             disabled={isLocked || !draft.trim() || sending}
             aria-label="Send message"
           >
             {sending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
           </Button>
         </div>
       </form>
       )}

      <AppealModal
        open={appealOpen}
        onOpenChange={setAppealOpen}
        reportId={appealReportId!}
        onSuccess={() => {
          setAppealOpen(false)
          setAppealReportId(null)
          void refreshAll()
          void globalMutate(CHAT_THREADS_KEY)
        }}
      />
      <QuickReportSheet
        open={reportOpen}
        onOpenChange={setReportOpen}
        loading={reporting}
        onSubmitReport={submitQuickReport}
      />
    </div>
  )
}

const CHAT_REPORT_REASONS = [
  'Data farming / Asking for personal info',
  'Off-platform contact or payment request',
  'Scam / Fake gig',
  'Harassment / Abusive behavior',
  'Other',
] as const

function QuickReportSheet({
  open,
  onOpenChange,
  loading,
  onSubmitReport,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  loading: boolean
  onSubmitReport: (reason: string, note: string) => Promise<void>
}) {
  const [reason, setReason] = useState<(typeof CHAT_REPORT_REASONS)[number]>(CHAT_REPORT_REASONS[0])
  const [details, setDetails] = useState('')

  useEffect(() => {
    if (open) {
      setReason(CHAT_REPORT_REASONS[0])
      setDetails('')
    }
  }, [open])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    await onSubmitReport(reason, details.trim())
  }

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => !loading && onOpenChange(nextOpen)}>
      <SheetContent
        side="top"
        className="mx-auto max-h-[85dvh] w-full max-w-md overflow-y-auto border-x border-warning-border bg-warning-soft pt-[max(1rem,env(safe-area-inset-top))] dark:bg-surface-sunken"
      >
        <SheetHeader>
          <SheetTitle className="text-foreground">Report this conversation</SheetTitle>
          <SheetDescription className="text-muted-foreground">
            Choose the reason that best fits. We&apos;ll include a recent text-only excerpt for review.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex flex-col gap-4 px-5 pb-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">What happened?</legend>
            {CHAT_REPORT_REASONS.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground has-[:checked]:border-warning has-[:checked]:bg-warning-soft"
              >
                <input
                  type="radio"
                  name="chat-report-reason"
                  value={option}
                  checked={reason === option}
                  onChange={() => setReason(option)}
                  className="mt-0.5 accent-[var(--warning)]"
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="chat-report-details" className="text-sm font-semibold">
              Details (optional)
            </label>
            <Textarea
              id="chat-report-details"
              value={details}
              onChange={(event) => {
                setDetails(event.currentTarget.value)
                event.currentTarget.style.height = 'auto'
                event.currentTarget.style.height = `${event.currentTarget.scrollHeight}px`
              }}
              showCount={false}
              placeholder="Add any context that may help our review."
              className="min-h-20 max-h-40 resize-y overflow-y-auto rounded-xl border-border bg-card"
            />
            <span className="text-right text-[11px] text-muted-foreground">{details.length}/500</span>
          </div>
          <SheetFooter className="flex-row justify-end p-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" className="bg-destructive text-white hover:bg-destructive/90" disabled={loading || !reason}>
              {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldAlert aria-hidden="true" />}
              Submit Report
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function DayDivider({ label }: { label: string }) {
  return (
    <div className="mb-3 flex items-center justify-center">
      <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">{label}</span>
    </div>
  )
}

function Bubble({ message, mine }: { message: ChatMessageDTO; mine: boolean }) {
  return (
    <div className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
          mine ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md bg-secondary text-foreground',
        )}
      >
        {message.body}
      </div>
      <span className="mt-1 px-1 text-[10px] text-muted-foreground">
        {formatClock(message.createdAt)}
        {mine ? (message.readAt ? ' · Read' : ' · Sent') : ''}
      </span>
    </div>
  )
}

function messageData(message: ChatMessageDTO) {
  try {
    return message.data ? (JSON.parse(message.data) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function appealWindowStatus(deadline: string | null) {
  if (!deadline) return 'closed'
  const parsedDeadline = parseManilaDateTime(deadline)
  return parsedDeadline && parsedDeadline.getTime() > Date.now() ? 'open' : 'closed'
}

function ReportNotice({
  message,
  thread,
  me,
  onAppeal,
  appealed = false,
}: {
  message: ChatMessageDTO
  thread: ChatThreadDTO
  me: number
  onAppeal: (reportId: number) => void
  appealed?: boolean
}) {
  const data = messageData(message)
  const reporterRole = (data.reporterRole ?? 'User') as string
  const status = (data.status ?? 'PENDING') as string
  const appealStatus = (data.appealStatus ?? null) as AppealStatus | null
  const deadline = (data.appealDeadline ?? null) as string | null
  const isTerminal = status === 'RESOLVED' || status === 'REJECTED' || status === 'REFUNDED'
  // Once the report is resolved/rejected/refunded the appeal window is closed regardless of the
  // stored deadline, so the card never keeps showing "Open" after an admin decision.
  const windowStatus = isTerminal ? 'closed' : appealWindowStatus(deadline)
  const appealUnderReview =
    !isTerminal &&
    (appealStatus === 'PENDING' || status === 'APPEALED' || (appealStatus == null && appealed))
  const canAppeal =
    me === Number(data.targetUserId) &&
    status === 'PENDING' &&
    !appealUnderReview &&
    windowStatus === 'open'

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-3 text-sm shadow-card">
       <div className="flex items-start gap-2">
         <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
         <div className="min-w-0 flex-1">
                       <span className="mb-1 inline-flex items-center rounded-full bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-warning-ink">System Notification</span>
           <p className="font-semibold leading-snug">{message.body}</p>
          <p className="mt-1 text-xs text-warning-ink">
            <span className="font-bold">Reported by:</span> {reporterRole} &nbsp;·&nbsp;
            <span className="font-bold">Gig:</span> {thread.jobTitle}
          </p>
          {(data.note as string) && (
            <p className="mt-1 text-xs text-warning-ink">
              <span className="font-bold">Note:</span> {String(data.note)}
            </p>
          )}
          <p className="mt-1 text-xs text-warning-ink">
            <span className="font-bold">Status:</span>{' '}
            {status === 'REFUNDED'
              ? 'Refunded'
              : status === 'RESOLVED'
              ? 'Resolved'
              : status === 'REJECTED'
              ? 'Rejected'
              : appealUnderReview
              ? 'Appealed — Under Review'
              : 'Pending'}
            &nbsp;·&nbsp;
            <span className="font-bold">Appeal window:</span>{' '}
            {windowStatus === 'open' ? `Open — closes ${deadline ? formatClock(deadline) : ''}` : 'Closed'}
          </p>
        </div>
      </div>
       {canAppeal ? (
                   <Button onClick={() => onAppeal(Number(data.reportId))} className="mt-2 h-9 rounded-lg bg-foreground px-3 text-xs font-bold text-background hover:bg-foreground/90">
           Appeal
         </Button>
       ) : appealUnderReview ? (
                   <span className="mt-2 inline-flex items-center rounded-lg bg-warning/20 px-3 py-1.5 text-xs font-bold text-warning-ink">
           {me === Number(data.targetUserId)
             ? '✓ Appeal Submitted — Under Review'
             : `${reporterRole === 'Client' ? 'Gigster' : 'Client'} Appealed — Under Review${reporterRole === 'Client' ? ' (Refund on Hold)' : ''}`}
         </span>
       ) : null}
    </div>
  )
}

function AppealNotice({ message }: { message: ChatMessageDTO }) {
  const data = messageData(message)
  const appealStatus = (data.appealStatus ?? 'PENDING') as AppealStatus
  const statusLabel =
    appealStatus === 'APPROVED'
      ? 'Approved — Upheld'
      : appealStatus === 'REJECTED'
      ? 'Rejected — Denied'
      : 'Under Review'
  return (
    <div className="rounded-xl border border-info-border bg-info-soft px-3.5 py-3 text-sm shadow-card">
      <p className="font-semibold leading-snug">{message.body}</p>
      {(data.reason as string) && (
        <p className="mt-1 text-xs text-info-ink">
          <span className="font-bold">Reason:</span> {String(data.reason)}
        </p>
      )}
      <p className="mt-1 text-xs text-info-ink">
        <span className="font-bold">Status:</span> {statusLabel}
      </p>
    </div>
  )
}

function SystemNotice({ message }: { message: ChatMessageDTO }) {
  return (
    <div className="flex justify-center">
      <div className="max-w-[88%] rounded-2xl border border-secondary bg-secondary px-4 py-2.5 text-center shadow-sm dark:border-secondary/50 dark:bg-secondary/20">
        <p className="text-xs leading-relaxed text-muted-foreground">{message.body}</p>
      </div>
    </div>
  )
}