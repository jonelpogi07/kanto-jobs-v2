import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  Bike,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  Check,
  Store,
  Wrench,
  BedDouble,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { SkillTag, VerifiedBadge } from '@/components/badges'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EditProfileDialog } from '@/components/edit-profile-dialog'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { PageHeader } from '@/components/layout/app-shell'
import { Stars } from '@/components/rating'
import { RequireAuth } from '@/components/require-auth'
import { useHideTutorialButtons } from '@/components/feature-tutorial-modal'
import { useAccent } from '@/context/AccentContext'
import { UserAvatar } from '@/components/user-avatar'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useMyMerchant, useMyPartnerRider, useMyServiceProvider, useMyToda, useMyTricycleDriver, useUserReviews } from '@/hooks/use-api'
import { LocationPinPicker } from '@/components/tricycle/location-pin-picker'
import type { Pin } from '@/types'
import { MyGigsterServices } from '@/components/gigster/my-gigster-services'
import { ME_KEY, useAuth } from '@/lib/auth'
import { timeAgo, WEEKDAYS, CATEGORY_LABELS, formatMemberSince, RATE_TYPE_VIEW_LABELS, formatLocation } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import { tokenStorage } from '@/services/token'
import { uploadProfileImage } from '@/lib/upload'
import type { UserDTO } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { hasPushSubscription, isPushSupported, lastPushError, subscribeToPush, unsubscribeFromPush } from '@/lib/push'
import { BlockedUsersList } from '@/components/blocked-users-list'
import { DeleteAccountDialog } from '@/components/delete-account-dialog'
import { LegalLinks } from '@/components/legal/legal-page'


export function ProfilePage() {
  useDocumentTitle('Profile')
  return (
    <>
      <PageHeader title="Profile" action={<GigCoinBadge />} />
      <RequireAuth title="Log in to view your profile">
        <ProfileContent />
      </RequireAuth>
    </>
  )
}

function ProfileContent() {
  const { user, signOut } = useAuth()
  const { data: merchant } = useMyMerchant()
  const { data: serviceProvider } = useMyServiceProvider()
  const { data: toda } = useMyToda()
  const { data: tricycleDriver } = useMyTricycleDriver()
  const { data: rider } = useMyPartnerRider()
  const { mutate } = useSWRConfig()
  const { accent, setAccent, presets } = useAccent()
  const [editing, setEditing] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  if (!user) return null

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const profileImage = await uploadProfileImage(file)
      await api.users.updateMe({ profileImage })
      await mutate([ME_KEY, tokenStorage.get()])
      toast.success('Profile photo updated')
    } catch (err) {
      toast.error('Could not update photo', {
        description: err instanceof Error ? err.message : 'Please try again.',
      })
    } finally {
      setUploading(false)
    }
    e.target.value = ''
  }

  async function onDownloadData() {
    setDownloading(true)
    try {
      const blob = await api.users.exportMyData()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'my-data.json'
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error('Could not download your data', {
        description: err instanceof Error ? err.message : 'Please try again.',
      })
    } finally {
      setDownloading(false)
    }
  }

  const address = formatLocation(user.barangay, user.city)
  const memberSince = formatMemberSince(user.createdAt)

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            <UserAvatar user={user} className="size-[70px] text-2xl" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-0 right-0 rounded-full bg-primary p-1.5 text-primary-foreground shadow disabled:opacity-60"
              aria-label="Change profile picture"
            >
              <Camera className="size-3.5" aria-hidden="true" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
          </div>

          <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
            <h2 className="text-xl font-extrabold">{user.fullName}</h2>
            {address ? (
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
                <span className="truncate">{address}</span>
              </p>
            ) : null}
            <div className="mt-0.5">
              {user.phoneVerified ? (
                <VerifiedBadge />
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                  Phone not verified
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {memberSince ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Calendar className="size-3.5" aria-hidden="true" />
              Member since {memberSince}
            </p>
          ) : null}

          {user.bio ? (
            <p className="break-words text-pretty text-sm leading-relaxed text-foreground/80">{user.bio}</p>
          ) : (
            <p className="text-sm italic text-muted-foreground">No bio added yet.</p>
          )}
        </div>

        <Button variant="outline" className="h-10 w-full" onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
          Edit Profile
        </Button>
        </section>

        {user.role !== 'ADMIN' && (
        <>
        <Stats user={user} />

      <section aria-labelledby="skills-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        <h2 id="skills-heading" className="text-sm font-bold">
          Skills
        </h2>
        {user.skills.length ? (
          <div className="flex flex-wrap gap-2">
            {user.skills.map((s) => (
              <SkillTag key={s}>{CATEGORY_LABELS[s as keyof typeof CATEGORY_LABELS] ?? s}</SkillTag>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Add a gigster service with a skill so posters know what you can do.</p>
        )}
      </section>

      <WorkPreferences user={user} />

      <MyGigsterServices />

        <section aria-labelledby="catalog-profiles-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <h2 id="catalog-profiles-heading" className="text-sm font-bold">Merchant & service profiles</h2>
          <Link to="/merchant-dashboard" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <Store className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{merchant ? 'Manage merchant storefront' : 'Become a merchant'}</span>
              <span className="block truncate text-xs text-muted-foreground">{merchant?.name ?? 'Set up a store and add products to the catalog.'}</span>
            </span>
          </Link>
          <Link to="/service-dashboard" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <Wrench className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{serviceProvider ? 'Manage service profile' : 'Offer home services'}</span>
              <span className="block truncate text-xs text-muted-foreground">{serviceProvider?.name ?? 'Create a professional profile and service packages.'}</span>
            </span>
          </Link>
          <Link to="/property-dashboard" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <BedDouble className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">List your property</span>
              <span className="block truncate text-xs text-muted-foreground">Apartments, hotels and resorts guests can book.</span>
            </span>
          </Link>
          <Link to="/tricycle-driver" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <Bike className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {tricycleDriver ? 'Manage tricycle driver profile' : 'Become a Partner Tricycle'}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {tricycleDriver ? tricycleDriver.todaName : 'Drive Pasakay passenger rides.'}
              </span>
            </span>
          </Link>
          <Link to="/explore?tab=orders" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <Truck className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {rider ? 'Rider dashboard' : 'Become a Partner Rider'}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {rider ? 'Take store delivery orders near you.' : 'Earn from store delivery orders.'}
              </span>
            </span>
          </Link>
          <Link to="/toda-dashboard" className="flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-secondary">
            <Bike className="size-5 text-[var(--accent-ink)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{toda ? 'Manage my TODA' : 'Register a TODA'}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {toda ? toda.name : 'Register your tricycle operators and drivers association.'}
              </span>
            </span>
          </Link>
        </section>

        <HomeLocationSection />
        </>
        )}

      <ContactCard user={user} />

      {user.role !== 'ADMIN' && <Reviews user={user} />}

      <AppAppearanceSection accent={accent} setAccent={setAccent} presets={presets} />

      <AppPwaUtilitiesSection />

      {user.role !== 'ADMIN' ? (
        <section aria-labelledby="account-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <h2 id="account-heading" className="text-sm font-bold">
            Account
          </h2>
          <Button variant="outline" className="h-10 w-full justify-start" onClick={onDownloadData} disabled={downloading}>
            <Download aria-hidden="true" />
            Download my data
          </Button>
          <Button
            variant="ghost"
            className="h-10 w-full justify-start bg-transparent text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setDeleteOpen(true)}
          >
            <ShieldAlert aria-hidden="true" />
            Delete account
          </Button>
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <h3 className="text-xs font-semibold text-muted-foreground">Blocked users</h3>
            <BlockedUsersList />
          </div>
        </section>
      ) : null}

      <LegalLinks className="self-center" />

      <Button
        variant="ghost"
        className="h-11 w-full justify-center bg-transparent text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => setConfirmLogout(true)}
      >
        <LogOut aria-hidden="true" />
        Log out
      </Button>

      {editing ? (
        <EditProfileDialog user={user} open={editing} onOpenChange={setEditing} />
      ) : null}
      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        intent="destructive"
        title="Log out of Kanto-Jobs?"
        description="You can sign back in anytime with your email and password."
        confirmLabel="Log out"
        cancelLabel="Stay signed in"
        onConfirm={() => {
          setConfirmLogout(false)
          signOut()
        }}
      />
    </div>
  )
}

function Stats({ user }: { user: UserDTO }) {
  const items = [
    { label: 'Rating', value: user.ratingCount ? user.ratingAverage.toFixed(1) : '—' },
    { label: 'Reviews', value: String(user.ratingCount ?? 0) },
    { label: 'Gigs done', value: String(user.completedGigs ?? 0) },
  ]
  return (
    <dl className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card py-3">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col items-center gap-0.5">
          <dd className="text-xl font-extrabold">{i.value}</dd>
          <dt className="text-[11px] font-medium text-muted-foreground">{i.label}</dt>
        </div>
      ))}
    </dl>
  )
}

function ContactRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const empty = !value || value === 'Not set'
  return (
    <li className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        <p className={cn('truncate text-sm', empty ? 'italic text-muted-foreground' : 'font-medium text-foreground')}>
          {value}
        </p>
      </div>
    </li>
  )
}

function ContactCard({ user }: { user: UserDTO }) {
  const rows: { icon: React.ReactNode; label: string; value: string }[] = [
    { icon: <Mail className="size-4" aria-hidden="true" />, label: 'Email', value: user.email ?? 'Not set' },
    { icon: <Phone className="size-4" aria-hidden="true" />, label: 'Phone', value: user.phone ?? 'Not set' },
    {
      icon: <Send className="size-4" aria-hidden="true" />,
      label: 'Viber',
      value: user.viberNumber ?? 'Not set',
    },
    {
      icon: <MessageCircle className="size-4" aria-hidden="true" />,
      label: 'Messenger',
      value: user.messengerUsername ?? 'Not set',
    },
  ]

  return (
    <section aria-labelledby="contact-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 id="contact-heading" className="text-sm font-bold">
        Contact &amp; Social Details
      </h2>
      <ul className="flex flex-col divide-y divide-border">
        {rows.map((r) => (
          <ContactRow key={r.label} icon={r.icon} label={r.label} value={r.value} />
        ))}
      </ul>
    </section>
  )
}

function WorkPreferences({ user }: { user: UserDTO }) {
  const safeDays = user.availableDays ?? []
  const anytime = safeDays.length === WEEKDAYS.length
  const selected = anytime ? [] : WEEKDAYS.filter((d) => safeDays.includes(d))

  const rateLabel = user.rateType ? RATE_TYPE_VIEW_LABELS[user.rateType] : 'Not specified'

  let negotiableLabel = 'Not specified'
  let negotiableClass = 'border-border bg-secondary text-muted-foreground'
  if (user.isNegotiable === true) {
    negotiableLabel = 'Negotiable'
    negotiableClass = 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)] dark:border-[var(--accent-border)] dark:bg-[var(--accent-soft)] dark:text-[var(--accent-ink)]'
  } else if (user.isNegotiable === false) {
    negotiableLabel = 'Fixed rate'
    negotiableClass = 'border-border bg-secondary text-foreground'
  }

  return (
    <section aria-labelledby="work-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 id="work-heading" className="text-sm font-bold">
        Work Preferences &amp; Rates
      </h2>

      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-medium text-muted-foreground">Working Days</p>
        {safeDays.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">Not set</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {anytime ? (
              <span className="inline-flex items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] dark:border-[var(--accent-border)] dark:bg-[var(--accent-soft)] dark:text-[var(--accent-ink)]">
                Anytime
              </span>
            ) : (
              selected.map((day) => (
                <span
                  key={day}
                  className="inline-flex items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)]"
                >
                  {day}
                </span>
              ))
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-foreground">
          <Clock className="size-3.5" aria-hidden="true" />
          {rateLabel}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold',
            negotiableClass,
          )}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          {negotiableLabel}
        </span>
      </div>
    </section>
  )
}

function Reviews({ user }: { user: UserDTO }) {
  const { data } = useUserReviews(user.id)
  const reviews = data?.content ?? []

  return (
    <section aria-labelledby="reviews-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 id="reviews-heading" className="text-sm font-bold">
          Reviews
        </h2>
        {user.ratingCount ? (
          <span className="flex items-center gap-1.5 text-sm font-bold">
            <Stars value={user.ratingAverage} size="size-3.5" />
            {user.ratingAverage.toFixed(1)}
          </span>
        ) : null}
      </div>
      {reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reviews yet. Complete a gig to earn your first one.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {reviews.map((r) => (
            <li key={r.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
              <UserAvatar user={r.reviewer} className="size-8 text-xs" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold">{r.reviewer.fullName}</p>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(r.createdAt)}</span>
                </div>
                <Stars value={r.rating} size="size-3" />
                {r.comment ? <p className="mt-1 text-sm text-foreground/80">{r.comment}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function AccentColorSection({
  accent,
  setAccent,
  presets,
}: {
  accent: ReturnType<typeof useAccent>['accent']
  setAccent: ReturnType<typeof useAccent>['setAccent']
  presets: ReturnType<typeof useAccent>['presets']
}) {
  const selectedPreset = presets.find((p) => p.id === accent)
  const selectedLabel = selectedPreset?.label ?? ''

  return (
    <div className="flex flex-col gap-2">
      <h3 id="accent-heading" className="text-sm font-bold flex items-center gap-2">
        Accent Color
        {selectedLabel && (
          <span className="text-sm font-normal text-muted-foreground" aria-hidden="true">
            · {selectedLabel}
          </span>
        )}
      </h3>
      <div
        className="grid grid-cols-6 gap-2"
        role="radiogroup"
        aria-labelledby="accent-heading"
      >
        {presets.map((p) => {
          const active = accent === p.id
          // Use dark ink for pastel swatches, white for orange
          const checkmarkColor = p.id === 'orange' ? '#ffffff' : '#0f172a'
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={p.label}
              onClick={() => setAccent(p.id)}
              className={cn(
                'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all',
                active
                  ? 'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-background'
                  : 'hover:ring-2 hover:ring-[var(--accent-primary)]',
              )}
              style={{ backgroundColor: p.swatch }}
            >
              {active && (
                <span className="flex size-full items-center justify-center">
                  <Check className="size-5 drop-shadow-sm" aria-hidden="true" style={{ color: checkmarkColor }} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function AppPwaUtilitiesSection() {
  const [deferred, setDeferred] = useState<any>(
    typeof window !== 'undefined' ? (window as any).__deferredInstallPrompt : null,
  )
  const [installed, setInstalled] = useState<boolean>(
    typeof window !== 'undefined' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true),
  )
  const [showModal, setShowModal] = useState(false)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? (window as any).__deferredInstallPrompt : null
    setDeferred(stored)
  }, [])

  async function install() {
    const prompt = deferred || (typeof window !== 'undefined' ? (window as any).__deferredInstallPrompt : null)
    if (!prompt) {
      setShowModal(true)
      return
    }
    prompt.prompt()
    const choice = await prompt.userChoice
    if (choice?.outcome === 'accepted') {
      setInstalled(true)
      setDeferred(null)
      if (typeof window !== 'undefined') {
        ;(window as any).__deferredInstallPrompt = null
      }
    }
  }

  async function clearCache() {
    setClearing(true)
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map((r) => r.unregister()))
      }
      if ('caches' in window) {
        const keys = await caches.keys()
        await Promise.all(keys.map((k) => caches.delete(k)))
      }
    } finally {
      window.location.reload()
    }
  }

  return (
    <section aria-labelledby="pwa-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 id="pwa-heading" className="text-sm font-bold">App &amp; PWA Utilities</h2>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Install App / Add to Home Screen</p>
          <p className="text-xs text-muted-foreground">Install Kanto-Jobs for quick access</p>
        </div>
        {installed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Installed
          </span>
        ) : (
          <Button variant="outline" size="sm" onClick={install}>
            <Download className="size-4" aria-hidden="true" />
            Install
          </Button>
        )}
      </div>
      <div className="border-t border-border pt-3">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Clear Cache &amp; Refresh</p>
            <p className="text-xs text-muted-foreground">Force-fetch the latest app version if screens look outdated</p>
          </div>
          <Button variant="outline" size="sm" onClick={clearCache} disabled={clearing}>
            <RefreshCw className={cn('size-4', clearing && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowModal(false)}>
          <div className="rounded-2xl border border-border bg-card p-4 text-sm max-w-xs w-full" onClick={(e) => e.stopPropagation()}>
            <p className="flex items-center gap-2 font-semibold">
              <Download className="size-4" aria-hidden="true" />
              Install Kanto-Jobs
            </p>
            <div className="mt-3 space-y-3 text-xs text-muted-foreground">
              <div>
                <p className="font-medium text-foreground mb-1">Android / Chrome / Edge</p>
                <p>Tap the browser menu (<kbd className="px-1.5 py-0.5 rounded bg-secondary border border-border font-mono text-[10px]">⋮</kbd>) and select <strong>Install app</strong> or <strong>Add to Home Screen</strong>.</p>
              </div>
              <div>
                <p className="font-medium text-foreground mb-1">iPhone / iPad (Safari)</p>
                <p>Tap the <strong>Share</strong> icon <span className="inline-flex items-center justify-center size-5 rounded bg-secondary border border-border">⬆</span> and select <strong>Add to Home Screen</strong>.</p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setShowModal(false)}>
              Got it
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
function AppAppearanceSection({
  accent,
  setAccent,
  presets,
}: {
  accent: ReturnType<typeof useAccent>['accent']
  setAccent: ReturnType<typeof useAccent>['setAccent']
  presets: ReturnType<typeof useAccent>['presets']
}) {
  const [hideTutorialButtons, setHideTutorialButtons] = useHideTutorialButtons()

  return (
    <section aria-labelledby="appearance-heading" className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <h2 id="appearance-heading" className="text-sm font-bold">
        System Settings
      </h2>
      <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Theme</p>
              <p className="text-xs text-muted-foreground">Choose light or dark</p>
            </div>
            <ThemeToggle />
          </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
          <div className="min-w-0 flex-1">
            <p id="hide-tutorial-buttons-label" className="text-sm font-medium">Hide tutorial buttons</p>
            <p className="text-xs text-muted-foreground">Hide ? and “How it works” help buttons</p>
          </div>
          <ToggleSwitch
            checked={hideTutorialButtons}
            onChange={setHideTutorialButtons}
            aria-labelledby="hide-tutorial-buttons-label"
          />
        </div>
        <div className="border-t border-border pt-3">
          <AccentColorSection accent={accent} setAccent={setAccent} presets={presets} />
        </div>
        <div className="border-t border-border pt-3">
          <PushNotificationSetting />
        </div>
      </div>
    </section>
  )
}
/** Phone (web push) notifications for this device: on subscribes, off removes this device's subscription. */
function PushNotificationSetting() {
  const supported = isPushSupported()
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(supported)
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!supported) return
    let active = true
    void hasPushSubscription().then((subscribed) => {
      if (!active) return
      setOn(subscribed)
      setBusy(false)
    })
    return () => {
      active = false
    }
  }, [supported])

  async function toggle(next: boolean) {
    setBusy(true)
    setNote('')
    if (next) {
      const result = await subscribeToPush()
      setOn(result === 'subscribed')
      if (result === 'denied') setNote('Notifications are blocked. Allow them in your browser or phone settings.')
      else if (result === 'unavailable') setNote(`Couldn't turn them on. ${lastPushError}`)
    } else {
      await unsubscribeFromPush()
      setOn(false)
    }
    setBusy(false)
  }

  const description = !supported
    ? 'Not available in this browser. On iPhone, add Kanto-Jobs to your Home Screen and open it from there.'
    : 'Alerts for applications, offers, orders and messages, even when the app is closed. Applies to this device.'

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p id="push-notifications-label" className="text-sm font-medium">Phone notifications</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <ToggleSwitch
          checked={on}
          onChange={(next) => void toggle(next)}
          disabled={!supported || busy}
          aria-labelledby="push-notifications-label"
        />
      </div>
      <p role="status" className="text-xs font-medium empty:hidden">{note}</p>
    </div>
  )
}

function HomeLocationSection() {
  const { user } = useAuth()
  const { mutate } = useSWRConfig()
  const [pin, setPin] = useState<Pin | null>(() =>
    user?.homeLat != null && user?.homeLng != null ? { lat: user.homeLat, lng: user.homeLng } : null,
  )
  const [saving, setSaving] = useState(false)
  // The pin matches what is stored: show it as saved so the tap visibly did something.
  const saved = !!pin && user?.homeLat != null && user?.homeLng != null && Math.abs(user.homeLat - pin.lat) < 1e-6 && Math.abs(user.homeLng - pin.lng) < 1e-6

  async function save() {
    if (!pin) return
    setSaving(true)
    try {
      await api.users.updateMyLocation({ lat: pin.lat, lng: pin.lng })
      await mutate([ME_KEY, tokenStorage.get()])
      toast.success('Home location saved')
    } catch (error) {
      toast.error('Could not save your home location', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="home-location-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 id="home-location-heading" className="text-sm font-bold">Home location</h2>
      <p className="text-xs text-muted-foreground">
        Your home location for pabili, pasakay and padeliver. It fills the pickup and the venue by default. Only you can see it.
      </p>
      <LocationPinPicker value={pin} onChange={setPin} height={180} />
      <Button type="button" variant="outline" disabled={!pin || saving || saved} onClick={() => void save()}>
        {saving ? 'Saving…' : saved ? 'Home location saved ✓' : 'Save home location'}
      </Button>
    </section>
  )
}
