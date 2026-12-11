import { useNavigate } from 'react-router'
import { useSWRConfig } from 'swr'
import {
  BedDouble,
  Bell,
  Bike,
  Briefcase,
  CheckCheck,
  ClipboardList,
  HandCoins,
  Loader2,
  MapPin,
  ShieldAlert,
  ShoppingBag,
  UserRound,
  Wallet,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/app-shell'
import { RequireAuth } from '@/components/require-auth'
import { Button } from '@/components/ui/button'
import { NOTIFICATIONS_UNREAD_KEY, useNotifications, useUnreadNotificationCount } from '@/hooks/use-api'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { NotificationDTO, Page } from '@/types'

const TYPE_ICONS: Record<string, React.ElementType> = {
  APPLICATION: ClipboardList,
  OFFER: HandCoins,
  GIG: Briefcase,
  NEARBY_GIG: MapPin,
  NEARBY_DELIVERY: Bike,
  SERVICE: Wrench,
  STAY: BedDouble,
  ORDER: ShoppingBag,
  WALLET: Wallet,
  REPORT: ShieldAlert,
  ACCOUNT: UserRound,
}

export function NotificationsPage() {
  useDocumentTitle('Notifications')
  const navigate = useNavigate()
  const { mutate: mutateGlobal } = useSWRConfig()
  const list = useNotifications()
  const { data: unread } = useUnreadNotificationCount()
  const hasUnread = (unread?.count ?? 0) > 0 || list.notifications.some((n) => !n.readAt)

  const setRead = (match: (n: NotificationDTO) => boolean) => {
    const now = new Date().toISOString()
    void list.mutate(
      (pages?: Page<NotificationDTO>[]) =>
        pages?.map((p) => ({ ...p, content: p.content.map((n) => (!n.readAt && match(n) ? { ...n, readAt: now } : n)) })),
      { revalidate: false },
    )
  }

  const open = (n: NotificationDTO) => {
    if (!n.readAt) {
      setRead((x) => x.id === n.id)
      void mutateGlobal(NOTIFICATIONS_UNREAD_KEY, (c?: { count: number }) => c && { count: Math.max(0, c.count - 1) }, { revalidate: false })
      api.notifications
        .markRead(n.id)
        .catch(() => void list.mutate())
        .finally(() => void mutateGlobal(NOTIFICATIONS_UNREAD_KEY))
    }
    if (n.link) navigate(n.link)
  }

  const markAllRead = () => {
    setRead(() => true)
    void mutateGlobal(NOTIFICATIONS_UNREAD_KEY, { count: 0 }, { revalidate: false })
    api.notifications
      .markAllRead()
      .catch(() => void list.mutate())
      .finally(() => void mutateGlobal(NOTIFICATIONS_UNREAD_KEY))
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        action={
          hasUnread ? (
            <Button variant="ghost" size="sm" onClick={markAllRead}>
              <CheckCheck className="size-4" aria-hidden="true" />
              Mark all read
            </Button>
          ) : null
        }
      />
      <RequireAuth title="Log in to see your notifications">
        <NotificationList list={list} onOpen={open} />
      </RequireAuth>
    </>
  )
}

function NotificationList({
  list,
  onOpen,
}: {
  list: ReturnType<typeof useNotifications>
  onOpen: (n: NotificationDTO) => void
}) {
  const { notifications, data, error, isLoading, hasMore, loadMore, isLoadingMore } = list

  if (isLoading && !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12" role="status">
        <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
        <span className="text-xs font-medium text-muted-foreground">Loading notifications…</span>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 px-8 py-12 text-center" role="alert">
        <p className="text-lg font-bold">Could not load notifications</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'Please try again.'}</p>
        <Button onClick={() => void list.mutate()}>Retry</Button>
      </div>
    )
  }

  if (!notifications.length) {
    return (
      <div className="mx-4 mt-4 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
          <Bell className="size-6" aria-hidden="true" />
        </span>
        <p className="text-[15px] font-semibold">No notifications yet</p>
        <p className="text-sm text-pretty text-muted-foreground">Updates on your gigs, offers and orders show up here.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col pb-6">
      <ul className="flex flex-col">
        {notifications.map((n) => (
          <li key={n.id}>
            <NotificationRow notification={n} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {hasMore ? (
        <div className="flex justify-center px-4 pt-4">
          <Button variant="outline" onClick={loadMore} disabled={isLoadingMore}>
            {isLoadingMore ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function NotificationRow({ notification: n, onOpen }: { notification: NotificationDTO; onOpen: (n: NotificationDTO) => void }) {
  const unread = !n.readAt
  const Icon = TYPE_ICONS[n.type] ?? Bell

  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className="flex w-full items-start gap-3 border-b border-border px-4 py-3.5 text-left outline-none transition-colors hover:bg-secondary/60 focus-visible:bg-secondary"
    >
      <span
        className={cn(
          'mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full',
          unread ? 'bg-primary-soft text-[var(--accent-ink)]' : 'bg-secondary text-muted-foreground',
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cn('truncate text-sm', unread ? 'font-extrabold' : 'font-semibold')}>
            {unread ? <span className="sr-only">Unread: </span> : null}
            {n.title}
          </p>
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            {timeAgo(n.createdAt)}
            {unread ? <span className="size-2 rounded-full bg-primary" aria-hidden="true" /> : null}
          </span>
        </div>
        <p className={cn('mt-0.5 line-clamp-2 text-sm', unread ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
          {n.body}
        </p>
      </div>
    </button>
  )
}
