import { Link } from 'react-router'
import { AlertCircle, Inbox, Loader2, MessageCircle } from 'lucide-react'
import { PageHeader } from '@/components/layout/app-shell'
import { RequireAuth } from '@/components/require-auth'
import { UserAvatar } from '@/components/user-avatar'
import { useChatThreads, CHAT_THREADS_KEY, useCrossTabRevalidation } from '@/hooks/use-api'
import { canChat, isStayThread } from '@/lib/application-access'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSWRConfig } from 'swr'
import { useCallback } from 'react'
import type { ChatThreadDTO } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { GigCoinBadge } from '@/components/GigCoinBadge'

export function MessagesPage() {
  useDocumentTitle('Inbox')
  return (
    <>
      <PageHeader
        title="Inbox"
        action={
          <>
            <GigCoinBadge />
            <span className="text-xs text-muted-foreground hidden sm:inline ml-2">Chat with clients and jobseekers</span>
          </>
        }
      />
      <RequireAuth title="Log in to see your messages">
        <ThreadList />
      </RequireAuth>
    </>
  )
}

function ThreadList() {
  const { data: threads, isLoading } = useChatThreads()
  const { mutate } = useSWRConfig()

  const revalidateThreads = useCallback(() => void mutate(CHAT_THREADS_KEY), [mutate])
  useCrossTabRevalidation(revalidateThreads)

  const visible = (threads ?? []).filter(
    (t) =>
      t.hasConversation !== false &&
      (isStayThread(t.id) ||
      canChat(t.applicationStatus) ||
      (t.jobStatus === 'CANCELLED' && t.hasReportNotice)),
  )

  if (isLoading && !threads) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="text-xs font-medium text-muted-foreground">Loading conversations…</span>
      </div>
    )
  }

  if (!visible.length) {
    return (
      <div className="mx-4 mt-4 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
          <MessageCircle className="size-6" aria-hidden="true" />
        </span>
        <p className="text-[15px] font-semibold">No conversations yet</p>
        <p className="text-sm text-pretty text-muted-foreground">
          Chats appear here once you start talking or negotiating a price.
        </p>
        <Link to="/explore" className="mt-2 text-sm font-semibold text-[var(--accent-ink)] underline-offset-4 hover:underline">
          Explore gigs
        </Link>
      </div>
    )
  }

  return (
    <ul className="flex flex-col pb-6">
      {visible.map((thread) => (
        <li key={thread.id}>
          <ThreadRow thread={thread} />
        </li>
      ))}
    </ul>
  )
}

function ThreadRow({ thread }: { thread: ChatThreadDTO }) {
  const unread = thread.unreadCount > 0
  const preview = thread.lastMessage ?? 'Say hi and coordinate the details.'
  const isSystem = Boolean(thread.hasReportNotice)

  return (
    <Link
      to={`/messages/${thread.id}`}
      className="flex items-start gap-3 border-b border-border px-4 py-3.5 outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary"
    >
      {isSystem ? (
        <span className="mt-0.5 flex size-11 items-center justify-center rounded-full bg-warning-soft text-warning-ink">
          <AlertCircle className="size-5" aria-hidden="true" />
        </span>
      ) : (
        <UserAvatar user={thread.otherUser} className="mt-0.5 size-11" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn('truncate text-sm', unread ? 'font-extrabold' : 'font-bold')}>
            {isSystem ? (thread.jobTitle ? `Dispute · ${thread.jobTitle}` : 'Dispute') : thread.otherUser.fullName}
          </p>
          <span className="shrink-0 text-[11px] text-muted-foreground">
            {thread.lastMessageAt ? timeAgo(thread.lastMessageAt) : ''}
          </span>
        </div>
        {isSystem ? null : <p className="truncate text-xs text-muted-foreground">{thread.jobTitle}</p>}
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className={cn('truncate text-sm', unread ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
            {preview}
          </p>
          {unread ? (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
              {thread.unreadCount > 9 ? '9+' : thread.unreadCount}
            </span>
          ) : (
            <Inbox className="size-4 shrink-0 text-muted-foreground/50" aria-hidden="true" />
          )}
        </div>
      </div>
    </Link>
  )
}