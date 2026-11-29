import { NavLink, Outlet, useLocation } from 'react-router'
import { Briefcase, Compass, MessageCircle, PlusCircle, Shield, UserRound } from 'lucide-react'
import { InstallPwaPrompt } from '@/components/InstallPwaPrompt'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useChatThreads } from '@/hooks/use-api'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/post-job', label: 'Post Gig', icon: PlusCircle },
  { to: '/my-gigs', label: 'My Gigs', icon: Briefcase },
  { to: '/messages', label: 'Inbox', icon: MessageCircle },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

const ADMIN_ITEM = { to: '/admin', label: 'Admin', icon: Shield }
const ADMIN_NAV_ITEMS = [NAV_ITEMS[3], NAV_ITEMS[4], ADMIN_ITEM]

export function AppShell() {
  const { pathname } = useLocation()
  const isAdminRoute = pathname.startsWith('/admin')

  return (
    <div className="min-h-dvh overflow-x-hidden bg-background sm:py-6">
      <div
        className={cn(
          'relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-background sm:h-[calc(100dvh-3rem)] sm:rounded-[2rem] sm:border sm:border-border sm:shadow-xl',
          isAdminRoute && 'md:max-w-7xl',
        )}
      >
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))]">
          <Outlet />
        </main>
        <InstallPwaPrompt />
        <BottomNav />
      </div>
    </div>
  )
}

function BottomNav() {
  const { user } = useAuth()
  const { data: threads } = useChatThreads({ refreshInterval: 30_000 })
  const items = user?.role === 'ADMIN' ? ADMIN_NAV_ITEMS : NAV_ITEMS
  const unread = (threads ?? [])
    .filter(
      (t) =>
        t.applicationStatus === 'SCREENING' ||
        t.applicationStatus === 'ACCEPTED' ||
        (t.jobStatus === 'CANCELLED' && t.hasReportNotice),
    )
    .reduce((total, thread) => total + thread.unreadCount, 0)

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)] sm:absolute"
    >
      <ul className={cn('grid', items.length === 3 ? 'grid-cols-3' : 'grid-cols-5')}>
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted-foreground transition-colors outline-none focus-visible:bg-secondary',
                  isActive && 'text-primary',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'relative flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-primary-soft',
                    )}
                  >
                    <Icon className="size-5" aria-hidden="true" strokeWidth={isActive ? 2.4 : 2} />
                    {to === '/messages' && unread > 0 ? (
                      <span className="absolute -top-1.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-card">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    ) : null}
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-extrabold text-foreground">{title}</h1>
        {subtitle ? <p className="truncate text-xs leading-tight text-muted-foreground">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        <ThemeToggle variant="icon" className="shrink-0" />
      </div>
    </header>
  )
}

