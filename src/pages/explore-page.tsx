import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Search, SearchX, X, MapPin, ChevronDown, Briefcase, Users, Store, Wrench, Mic } from 'lucide-react'
import { CategoryPills, FilterButton, type FeedFilters } from '@/components/explore/explore-controls'
import { BrandLogo } from '@/components/brand-logo'
import { JobCard, JobCardSkeleton } from '@/components/job-card'
import { UserAvatar } from '@/components/user-avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isSpeechRecognitionSupported } from '@/components/explore/voice-to-gig-sheet'
import { usePostJobModal } from '@/context/PostJobModalContext'
import { useJobSearch, useMyJobs, useNearbyGigsters, useRefreshAll, useMerchants, useServiceProviders } from '@/hooks/use-api'
import { formatPay, formatSchedule, CATEGORY_LABELS, MERCHANT_CATEGORIES, MERCHANT_CATEGORY_LABELS, SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from '@/lib/format'
import { cn, initials } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { loginHref } from '@/components/require-auth'
import { api } from '@/services/api'
import type { JobCategory, ApplicationDTO, NearbyGigsterDTO, LocationOption, MerchantCategory, ServiceCategory } from '@/types'
import { UrgencyBadge, VerifiedBadge } from '@/components/badges'
import { RatingInline } from '@/components/rating'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { MerchantCard } from '@/components/merchant/merchant-card'
import { MerchantCardSkeleton } from '@/components/merchant/merchant-card-skeleton'
import { ServiceCard } from '@/components/service/service-card'
import { ServiceCardSkeleton } from '@/components/service/service-card-skeleton'
import { useSystemSettings } from '@/hooks/use-system-settings'

type ExploreTab = 'gigs' | 'gigsters' | 'merchant' | 'services'

function CatalogCategoryPills<Category extends string>({
  value,
  categories,
  labels,
  onChange,
  multi = false,
}: {
  value: Category | Category[] | undefined
  categories: readonly Category[]
  labels: Record<Category, string>
  onChange: (value: Category | Category[] | undefined) => void
  multi?: boolean
}) {
  const selectedValues = Array.isArray(value) ? value : (value ? [value] : [])
  const isSelected = (cat: Category) => selectedValues.includes(cat)
  
  return (
    <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4" role="group" aria-label="Categories">
      <button
        type="button"
        aria-pressed={selectedValues.length === 0}
        onClick={() => onChange(multi ? [] : undefined)}
        className={cn(
          'h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus:outline-none',
          selectedValues.length === 0
            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
            : 'border-border bg-card text-foreground hover:border-foreground/30',
        )}
      >
        All
      </button>
      {categories.map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={isSelected(category)}
          onClick={() => {
            if (multi) {
              const next = isSelected(category)
                ? selectedValues.filter(c => c !== category)
                : [...selectedValues, category]
              onChange(next.length > 0 ? next : undefined)
            } else {
              onChange(isSelected(category) ? undefined : category)
            }
          }}
          className={cn(
            'h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-colors outline-none focus:outline-none',
            isSelected(category)
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
              : 'border-border bg-card text-foreground hover:border-foreground/30',
          )}
        >
          {labels[category]}
        </button>
      ))}
    </div>
  )
}

export function ExplorePage() {
  const { user } = useAuth()
  const { openVoiceToGig } = usePostJobModal()
  const speechRecognitionSupported = isSpeechRecognitionSupported()
  const { data: systemSettings } = useSystemSettings()
  const [tab, setTab] = useState<ExploreTab>('gigs')
  useEffect(() => {
    if (tab === 'merchant' && systemSettings?.merchantsEnabled === false) setTab('gigs')
    if (tab === 'services' && systemSettings?.servicesEnabled === false) setTab('gigs')
  }, [tab, systemSettings?.merchantsEnabled, systemSettings?.servicesEnabled])
  const [queries, setQueries] = useState<Record<ExploreTab, string>>({
    gigs: '',
    gigsters: '',
    merchant: '',
    services: '',
  })
  const query = queries[tab]
  const deferredQuery = useDeferredValue(query)
  const [category, setCategory] = useState<JobCategory | undefined>()
  const [merchantCategory, setMerchantCategory] = useState<MerchantCategory[] | undefined>()
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory | undefined>()
  const [filters, setFilters] = useState<FeedFilters>({ minPay: undefined, availableDays: [], rateType: [], compensationTypes: [] })
  const [gigLocation, setGigLocation] = useState<LocationOption | null>(null)
  const [gigsterLocation, setGigsterLocation] = useState<LocationOption | null>(null)
  const [merchantLocation, setMerchantLocation] = useState<LocationOption | null>(null)
  const [serviceLocation, setServiceLocation] = useState<LocationOption | null>(null)
  const [gigsterSort, setGigsterSort] = useState<'recommended' | 'rating' | 'completed'>('recommended')
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)
  const [inviteTargetGigster, setInviteTargetGigster] = useState<NearbyGigsterDTO | null>(null)
  const [invitingGigId, setInvitingGigId] = useState<number | null>(null)
  const [appsByGig, setAppsByGig] = useState<Record<number, ApplicationDTO[]>>({})

  const { data: myJobsData } = useMyJobs()
  const openGigs = useMemo(() => myJobsData?.content.filter((j) => j.status === 'OPEN') ?? [], [myJobsData])
  const refreshAll = useRefreshAll()

  useDocumentTitle('Explore')

  // Active location for each tab — null means "Any location" (no filter)
  const activeGigLocation = gigLocation
  const activeGigsterLocation = gigsterLocation
  const activeMerchantLocation = merchantLocation
  const activeServiceLocation = serviceLocation

  useEffect(() => {
    if (!sortOpen) return
    function onDown(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [sortOpen])

  const { data, isLoading, error } = useJobSearch(tab === 'gigs' ? {
    q: deferredQuery,
    category,
    ...filters,
    barangay: activeGigLocation?.barangay,
    city: activeGigLocation?.city,
  } : null)

  const { data: nearbyData } = useNearbyGigsters(
    tab === 'gigsters'
      ? {
          category,
          barangay: activeGigsterLocation?.barangay,
          city: activeGigsterLocation?.city,
          anyLocation: activeGigsterLocation === null,
        }
      : null,
  )
  const { data: merchantData, isLoading: merchantsLoading, error: merchantsError } = useMerchants(
    tab === 'merchant' ? {
      q: deferredQuery,
      categories: merchantCategory,
      category: merchantCategory?.[0], // fallback for legacy
      barangay: activeMerchantLocation?.barangay,
      city: activeMerchantLocation?.city,
    } : null,
  )
  const { data: serviceData, isLoading: servicesLoading, error: servicesError } = useServiceProviders(
    tab === 'services' ? {
      q: deferredQuery,
      category: serviceCategory,
      barangay: activeServiceLocation?.barangay,
      city: activeServiceLocation?.city,
    } : null,
  )
  const gigsters = nearbyData?.gigsters ?? []
  const merchants = merchantData?.content ?? []
  const providers = serviceData?.content ?? []

  useEffect(() => {
    if (!inviteTargetGigster) {
      setAppsByGig({})
      return
    }
    let cancelled = false
    Promise.all(openGigs.map(async (g) => [g.id, await api.jobs.applications(g.id)] as const)).then((results) => {
      if (cancelled) return
      const map: Record<number, ApplicationDTO[]> = {}
      for (const [id, page] of results) map[id] = page.content
setAppsByGig(map)
     }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [inviteTargetGigster, openGigs])
  const jobs = data?.content ?? []
  const urgentCount = jobs.filter((j) => j.timing === 'URGENT').length

  const GLOBAL_MEAN_RATING = gigsters.length
    ? gigsters.reduce((s, g) => s + g.ratingAverage, 0) / gigsters.length
    : 0
  const MIN_RATINGS = 10
  const bayesianRating = (g: NearbyGigsterDTO) => {
    const v = Math.max(g.completedGigs, 1)
    return (v / (v + MIN_RATINGS)) * g.ratingAverage + (MIN_RATINGS / (v + MIN_RATINGS)) * GLOBAL_MEAN_RATING
  }

  const needle = deferredQuery.trim().toLowerCase()
  const filteredGigsters = useMemo(() => gigsters
    .filter((g) => {
      if (category && !g.skills.includes(category)) return false
      if (!needle) return true
      return [g.fullName, g.barangay, g.city].some((f) => f.toLowerCase().includes(needle))
    })
    .sort((a, b) => {
      if (gigsterSort === 'rating') {
        const weightedScore = (g: NearbyGigsterDTO) => ((g.ratingCount * g.ratingAverage) + (10 * 4.5)) / (g.ratingCount + 10)
        const diff = weightedScore(b) - weightedScore(a)
        if (diff !== 0) return diff
        return b.ratingCount - a.ratingCount
      }
      if (gigsterSort === 'completed') {
        if (b.completedGigs !== a.completedGigs) return b.completedGigs - a.completedGigs
        return b.ratingAverage - a.ratingAverage
      }
      const scoreA = bayesianRating(a) * 20 + Math.sqrt(a.completedGigs)
      const scoreB = bayesianRating(b) * 20 + Math.sqrt(b.completedGigs)
      return scoreB - scoreA
    }), [gigsters, category, needle, gigsterSort, GLOBAL_MEAN_RATING])

  const exploreTabs: { id: ExploreTab; label: string; Icon: typeof Briefcase }[] = ([
    { id: 'gigs', label: 'Gigs', Icon: Briefcase },
    { id: 'gigsters', label: 'Gigsters', Icon: Users },
    { id: 'merchant', label: 'Merchant', Icon: Store },
    { id: 'services', label: 'Services', Icon: Wrench },
  ] satisfies { id: ExploreTab; label: string; Icon: typeof Briefcase }[]).filter(({ id }) =>
    (id !== 'merchant' || systemSettings?.merchantsEnabled !== false) &&
    (id !== 'services' || systemSettings?.servicesEnabled !== false),
  )

  async function handleInvite(gigId: number) {
    if (!inviteTargetGigster) return
    setInvitingGigId(gigId)
    try {
      await api.jobs.inviteGigsterToGig(gigId, {
        id: inviteTargetGigster.id,
        name: inviteTargetGigster.fullName,
        avatarInitials: initials(inviteTargetGigster.fullName),
        rating: inviteTargetGigster.ratingAverage,
        completedGigs: inviteTargetGigster.completedGigs,
        barangay: inviteTargetGigster.barangay,
        skills: inviteTargetGigster.skills as JobCategory[],
        phone: undefined,
      })
      toast.success(`Invitation sent to ${inviteTargetGigster.fullName}!`)
      setInviteTargetGigster(null)
      await refreshAll()
    } catch (e) {
      toast.error('Could not send invitation', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setInvitingGigId(null)
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex flex-col gap-3 border-b border-border bg-background/95 px-4 pb-3 backdrop-blur">
        <div className="flex h-16 shrink-0 items-center justify-between gap-2">
          <Link
            to="/explore"
            aria-label="Kanto Jobs home"
            className="shrink-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo size="sm" />
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <Link to="/profile" aria-label="Your profile" className="shrink-0 rounded-full">
                <UserAvatar user={user} />
              </Link>
            ) : (
              <Link
                to="/login"
                className="shrink-0 rounded-full bg-foreground px-4 py-2 text-xs font-bold text-background hover:bg-foreground/90"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="explore-search" className="sr-only">Search gigs</label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="explore-search"
              type="search"
              value={query}
              onChange={(e) => setQueries((current) => ({ ...current, [tab]: e.target.value }))}
              placeholder={
                tab === 'gigs' ? 'Search delivery, linis, tutor...' :
                tab === 'gigsters' ? 'Search gigsters...' :
                tab === 'merchant' ? 'Search stores and products...' : 'Search service providers...'
              }
              className="h-11 w-full rounded-xl border border-border bg-card pr-12 pl-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            {speechRecognitionSupported ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label="Create a gig by voice"
                className="absolute top-1/2 right-1 min-h-[36px] min-w-[36px] -translate-y-1/2 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => openVoiceToGig()}
              >
                <Mic className="size-4.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
          <div className="shrink-0">
              <FilterButton
                filters={filters}
                onChange={setFilters}
                mode={tab === 'merchant' || tab === 'services' ? 'catalog' : tab}
                location={
                  tab === 'gigsters' ? activeGigsterLocation :
                  tab === 'merchant' ? activeMerchantLocation :
                  tab === 'services' ? activeServiceLocation : activeGigLocation
                }
                isAnyLocation={
                  tab === 'gigsters' ? activeGigsterLocation === null :
                  tab === 'merchant' ? activeMerchantLocation === null :
                  tab === 'services' ? activeServiceLocation === null : activeGigLocation === null
                }
                onLocationChange={(loc) => {
                  if (tab === 'gigsters') {
                    setGigsterLocation(loc)
                    return
                  }
                  if (tab === 'merchant') {
                    setMerchantLocation(loc)
                    return
                  }
                  if (tab === 'services') {
                    setServiceLocation(loc)
                    return
                  }
                  setGigLocation(loc)
                }}
              />
          </div>
        </div>
        {!speechRecognitionSupported ? (
          <p role="status" className="px-1 text-xs text-muted-foreground">
            Voice input is not available in this browser. You can still search or post a gig by typing.
          </p>
        ) : null}
        {tab === 'gigs' || tab === 'gigsters' ? (
          <CategoryPills value={category} onChange={setCategory} />
        ) : tab === 'merchant' ? (
          <CatalogCategoryPills
            value={merchantCategory}
            labels={MERCHANT_CATEGORY_LABELS}
            categories={MERCHANT_CATEGORIES}
            onChange={(value) => setMerchantCategory(Array.isArray(value) ? value : undefined)}
            multi={true}
          />
        ) : (
          <CatalogCategoryPills
            value={serviceCategory}
            labels={SERVICE_CATEGORY_LABELS}
            categories={SERVICE_CATEGORIES}
            onChange={(value) => setServiceCategory(Array.isArray(value) ? value[0] : value)}
          />
        )}
        <div className="flex rounded-full bg-muted p-1">
          {exploreTabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-1.5 text-[10px] font-bold transition sm:text-xs ${tab === id ? 'bg-background shadow' : 'text-muted-foreground'}`}
              aria-pressed={tab === id}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </header>

      {tab === 'gigs' ? (
        <section aria-labelledby="feed-heading" className="flex flex-col gap-3 px-4 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="feed-heading" className="text-base font-extrabold whitespace-nowrap shrink-0">
              {isLoading
                ? 'Finding gigs...'
                : jobs.length === 1
                  ? '1 gig nearby'
                  : `${jobs.length} gigs nearby`}
            </h2>
            {urgentCount > 0 ? (
              <span className="inline-flex items-center whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                {`⚡ ${urgentCount} urgent today`}
              </span>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {error.message}
            </p>
          ) : isLoading ? (
            <>
              <JobCardSkeleton />
              <JobCardSkeleton />
              <JobCardSkeleton />
            </>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No gigs match yet</p>
              <p className="text-sm text-muted-foreground">Try another category or barangay, or post your own.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {jobs.map((job) => (
                <li key={job.id}>
                  <JobCard job={job} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : tab === 'gigsters' ? (
        <section aria-labelledby="gigsters-heading" className="flex flex-col gap-3 px-4 pt-4">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <h2 id="gigsters-heading" className="min-w-0 flex-1 truncate text-base font-extrabold">
              {filteredGigsters.length === 1
                ? '1 gigster nearby'
                : `${filteredGigsters.length} gigsters nearby`}
            </h2>
            <div ref={sortRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setSortOpen((o) => !o)}
                className={cn(
                  'flex h-10 max-w-[58vw] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border border-border bg-card px-3 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/40 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30',
                  sortOpen && 'border-primary/50 bg-primary/5 text-[var(--accent-ink)]',
                )}
                aria-label="Sort gigsters"
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
              >
                <span className="min-w-0 truncate">
                  {gigsterSort === 'recommended' ? 'Recommended' : gigsterSort === 'rating' ? 'Highest Rating' : 'Most Gigs Completed'}
                </span>
                <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
              </button>
              {sortOpen ? (
                <div className="absolute right-0 top-full z-30 mt-1.5 min-w-[190px] max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-1 shadow-lg">
                  {([
                    { value: 'recommended', label: 'Recommended' },
                    { value: 'rating', label: 'Highest Rating' },
                    { value: 'completed', label: 'Most Gigs Completed' },
                  ] as const).map((opt) => {
                    const active = gigsterSort === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setGigsterSort(opt.value)
                          setSortOpen(false)
                        }}
                        className={cn(
                          'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-colors hover:bg-secondary',
                          active && 'bg-primary/10 text-[var(--accent-ink)]',
                        )}
                      >
                        <span>{opt.label}</span>
                        {active ? <span aria-hidden="true">✓</span> : null}
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>
          {filteredGigsters.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No gigsters found nearby</p>
              <p className="text-sm text-muted-foreground">Try changing your barangay or category, or check back later.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {filteredGigsters.map((g) => (
                <li key={g.id} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-[var(--accent-ink)] shrink-0">
                      {initials(g.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-bold text-base">{g.fullName}</span>
                        {g.phoneVerified && <VerifiedBadge compact />}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <RatingInline average={g.ratingAverage} count={g.ratingCount} />
                        <span>{g.completedGigs} gigs completed</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="size-3 shrink-0" aria-hidden="true" />
                          {g.barangay}, {g.city}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {g.skills.map((s) => (
                      <span key={s} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">{CATEGORY_LABELS[s as JobCategory] ?? s}</span>
                    ))}
                  </div>
                  {user ? (
                    <button
                      type="button"
                      className="mt-3 w-full rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                      onClick={() => setInviteTargetGigster(g)}
                    >
                      Invite to Gig
                    </button>
                  ) : (
                    <Link
                      to={loginHref('/explore')}
                      className="mt-3 w-full flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
                    >
                      Log in to Invite
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : tab === 'merchant' ? (
        <section aria-labelledby="merchant-heading" className="flex flex-col gap-3 px-4 pt-4">
          <h2 id="merchant-heading" className="text-base font-extrabold">
            {merchantsLoading ? 'Finding stores...' : `${merchants.length} stores nearby`}
          </h2>
          {merchantsError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {merchantsError.message}
            </p>
          ) : merchantsLoading ? (
            <>
              <MerchantCardSkeleton />
              <MerchantCardSkeleton />
            </>
          ) : merchants.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <Store className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No stores match yet</p>
              <p className="text-sm text-muted-foreground">Try another category or location.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {merchants.map((merchant) => (
                <li key={merchant.id}><MerchantCard merchant={merchant} /></li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-labelledby="services-heading" className="flex flex-col gap-3 px-4 pt-4">
          <h2 id="services-heading" className="text-base font-extrabold">
            {servicesLoading ? 'Finding providers...' : `${providers.length} service providers nearby`}
          </h2>
          {servicesError ? (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {servicesError.message}
            </p>
          ) : servicesLoading ? (
            <>
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
            </>
          ) : providers.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <Wrench className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No service providers match yet</p>
              <p className="text-sm text-muted-foreground">Try another category or location.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {providers.map((provider) => (
                <li key={provider.id}><ServiceCard provider={provider} /></li>
              ))}
            </ul>
          )}
        </section>
      )}

      {inviteTargetGigster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="invite-modal-title">
          <div className="w-full max-w-md rounded-2xl bg-card p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="invite-modal-title" className="text-lg font-bold">
                Invite {inviteTargetGigster.fullName} to a Gig
              </h2>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setInviteTargetGigster(null)}
                aria-label="Close modal"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            {openGigs.length === 0 ? (
              <div className="mt-4 flex flex-col items-center gap-3 text-center text-sm text-muted-foreground">
                <p>You don&apos;t have any open gigs to invite this gigster to.</p>
                <Link to="/post-job" onClick={() => setInviteTargetGigster(null)} className={cn(buttonVariants(), 'mt-2')}>
                  Post a Gig
                </Link>
              </div>
            ) : (
              <ul className="mt-4 max-h-60 overflow-y-auto flex flex-col gap-2">
                {openGigs.map((gig) => {
                  const apps = appsByGig[gig.id] ?? []
                  const norm = (s?: string | null) => s?.trim().toLowerCase()
                  const match = apps.find((app) => {
                    const st = app.status.toLowerCase()
                    if (!['invited', 'pending', 'screening', 'accepted'].includes(st)) return false
                    return (
                      app.applicant.id === inviteTargetGigster?.id ||
                      norm(app.applicant.fullName) === norm(inviteTargetGigster?.fullName ?? '')
                    )
                  })
                  const already = !!match
                  const badge = match
                    ? match.status.toLowerCase() === 'invited'
                      ? 'Already Invited'
                      : 'Already Applied'
                    : null
                  return (
                    <li key={gig.id}>
                      <button
                        type="button"
                        className={cn(
                          'w-full text-left rounded-xl border border-border bg-background p-3 hover:bg-secondary/50 transition disabled:opacity-50 disabled:cursor-not-allowed',
                          already && 'pointer-events-none opacity-60',
                        )}
                        onClick={() => handleInvite(gig.id)}
                        disabled={invitingGigId === gig.id || already}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{gig.title}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span className="font-bold text-success dark:text-emerald-400">{formatPay(gig.amount, gig.compensationType)}</span>
                              <UrgencyBadge timing={gig.timing} />
                              <span>{gig.barangay}, {gig.city.split(',')[0]}</span>
                              <span>{formatSchedule(gig)}</span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {badge ? (
                              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">{badge}</span>
                            ) : null}
                            {invitingGigId === gig.id && (
                              <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-ink)]">
                                <span className="size-3.5 animate-spin rounded-full border-2 border-[var(--accent-ink)] border-t-transparent" aria-hidden="true" />
                                Inviting...
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}

    </>
  )
}
