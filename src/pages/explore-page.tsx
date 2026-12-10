import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Search, SearchX, X, Briefcase, Users, Store, Wrench, Mic, HelpCircle, Bike, BedDouble, Home, Minus, Plus } from 'lucide-react'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { TricycleTab } from '@/components/tricycle/tricycle-tab'
import {
  DEFAULT_TRICYCLE_FILTERS,
  TricycleFilterButton,
  TricycleHeaderRow,
  type TricycleFilters,
  type TricycleModeFilter,
} from '@/components/tricycle/tricycle-filters'
import { CategoryPills, FilterButton, type FeedFilters } from '@/components/explore/explore-controls'
import { BrandLogo } from '@/components/brand-logo'
import { JobCard, JobCardSkeleton } from '@/components/job-card'
import { UserAvatar } from '@/components/user-avatar'
import { Button } from '@/components/ui/button'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useJobSearch, useMyJobs, useNearbyGigsters, useRefreshAll, useRefreshFeeds, useBrowseRevalidate, useMerchants, useServiceProviders, useProperties } from '@/hooks/use-api'
import { formatPay, formatSchedule, CATEGORY_LABELS, MERCHANT_CATEGORIES, MERCHANT_CATEGORY_LABELS, SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS, PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from '@/lib/format'
import { cn, initials } from '@/lib/utils'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import type { JobCategory, ApplicationDTO, JobPostDTO, NearbyGigsterDTO, LocationOption, MerchantCategory, ServiceCategory, PropertyType } from '@/types'
import { UrgencyBadge } from '@/components/badges'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { MerchantCard } from '@/components/merchant/merchant-card'
import { MerchantCardSkeleton } from '@/components/merchant/merchant-card-skeleton'
import { ServiceCard } from '@/components/service/service-card'
import { GigsterCard } from '@/components/gigster/gigster-card'
import { GigsterDetailSheet } from '@/components/gigster/gigster-detail-sheet'
import { ServiceCardSkeleton } from '@/components/service/service-card-skeleton'
import { PropertyCard } from '@/components/property/property-card'
import { PropertyCardSkeleton } from '@/components/property/property-card-skeleton'
import { useSystemSettings } from '@/hooks/use-system-settings'
import { FeatureTutorialModal, VOICE_SEARCH_TUTORIAL_STEPS } from '@/components/feature-tutorial-modal'
import { MicPermissionDialog } from '@/components/mic-permission-dialog'
import {
  findExploreTabIntent,
  hasIncompleteTabKeywordPhrase,
  queryForTab,
  resolveSearchTab,
  searchTermForTab,
  type ExploreTab,
  type ExploreTabIntent,
} from '@/lib/explore-search'
import { matchesGigsterFilters } from '@/lib/gigster-filters'
import { isPastDue } from '@/lib/gig-time'
import { getManilaDateTimeParts } from '@/lib/date-time'
import { usePostJobModal } from '@/context/PostJobModalContext'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'
import { DatePicker } from '@/components/ui/date-picker'

interface VoiceSearchResultLike {
  readonly 0: { transcript: string; isFinal: boolean }
}

interface VoiceSearchResultsLike {
  readonly length: number
  readonly [index: number]: VoiceSearchResultLike
}

interface VoiceSearchResultEvent extends Event {
  readonly results: VoiceSearchResultsLike
}

interface VoiceSearchErrorEvent extends Event {
  readonly error: string
}

interface VoiceSearchRecognition {
  continuous: boolean
  interimResults: boolean
  lang: string
  onstart: (() => void) | null
  onresult: ((event: VoiceSearchResultEvent) => void) | null
  onerror: ((event: VoiceSearchErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type VoiceSearchRecognitionConstructor = new () => VoiceSearchRecognition
type VoiceSearchWindow = Window & {
  SpeechRecognition?: VoiceSearchRecognitionConstructor
  webkitSpeechRecognition?: VoiceSearchRecognitionConstructor
}

function getVoiceSearchRecognitionConstructor() {
  if (typeof window === 'undefined') return null
  const speechWindow = window as VoiceSearchWindow
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null
}

function getVoiceSearchErrorMessage(error: string) {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return 'Microphone access was blocked. Allow microphone access in your browser settings, then try voice search again.'
  }
  if (error === 'audio-capture') {
    return 'We could not access a microphone. Check your device and permissions, then try again.'
  }
  if (error === 'no-speech') return 'We did not catch any speech. Try again when you are ready.'
  if (error === 'network') return 'Voice search needs an internet connection. Check your connection and try again.'
  return 'Voice search could not start. Please try typing your search instead.'
}

function normalizeVoiceSearchQuery(results: VoiceSearchResultsLike) {
  return Array.from({ length: results.length }, (_result, index) => results[index][0].transcript)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/[.!?,;:…]+$/u, '')
    .trim()
    .slice(0, 500)
}

const EXPLORE_TAB_ORDER: readonly ExploreTab[] = ['gigs', 'gigsters', 'tricycle', 'merchant', 'services', 'properties']
// Survive Explore unmounting (opening a detail page), so coming back restores the tab and its scroll.
let lastExploreTab: ExploreTab = 'gigs'
const savedTabScrollTops: Partial<Record<ExploreTab, number>> = {}
/** Scroll movement (px) ignored before the header reacts, so it never jitters. */
const HEADER_SCROLL_THRESHOLD = 10
/** Downward finger drag (px) at the top of the feed that pulls the header back. */
const HEADER_PULL_THRESHOLD = 40
/** Within this distance (px) of the feed top, scrolling up brings the header back; nowhere else does. */
const HEADER_NEAR_TOP = 80
/** Cumulative downward scroll (px) needed to hide the header... */
const HEADER_HIDE_THRESHOLD = 45
/** ...once the feed is scrolled past this point (px). */
const HEADER_HIDE_MIN_TOP = 120
/** Breathing room kept above the pinned mode switcher when the header collapses. */
const PINNED_SWITCHER_GAP = 8
const SWIPE_MIN_DISTANCE = 50
/** Most guests the stay search accepts; the booking still checks each room's limit. */
const MAX_STAY_GUESTS = 16

/** True when the touch started inside something that already scrolls sideways (pills, carousels). */
function startsInHorizontalScroller(target: Element | null, boundary: Element) {
  for (let node = target; node && node !== boundary; node = node.parentElement) {
    const { overflowX } = getComputedStyle(node)
    if ((overflowX === 'auto' || overflowX === 'scroll') && node.scrollWidth > node.clientWidth) return true
  }
  return false
}

const GIGSTER_SORT_OPTIONS: { value: 'recommended' | 'rating' | 'completed'; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest Rating' },
  { value: 'completed', label: 'Most Gigs Completed' },
]

function normalizeSearchText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function compactSearchText(value: string) {
  return normalizeSearchText(value).replace(/\s/g, '')
}

function normalizePhoneticSearchText(value: string) {
  return compactSearchText(value)
    .replace(/ck/g, 'k')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1')
}

function getEditDistance(left: string, right: string, maxDistance: number) {
  const tooFar = maxDistance + 1
  if (Math.abs(left.length - right.length) > maxDistance) return tooFar
  let previous = Array.from({ length: right.length + 1 }, (_value, index) => index <= maxDistance ? index : tooFar)
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = Array.from({ length: right.length + 1 }, () => tooFar)
    if (leftIndex <= maxDistance) current[0] = leftIndex
    const start = Math.max(1, leftIndex - maxDistance)
    const end = Math.min(right.length, leftIndex + maxDistance)
    for (let rightIndex = start; rightIndex <= end; rightIndex += 1) {
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      )
    }
    previous = current
  }
  return previous[right.length]
}

interface SearchMatch {
  score: number
  isFuzzy: boolean
}

function getSearchMatchScore(query: string, fields: readonly (string | null | undefined)[]) {
  if (!query) return { score: 0, isFuzzy: false } satisfies SearchMatch
  const words = query.split(' ').filter(Boolean)
  const normalizedFields = fields
    .filter((field): field is string => Boolean(field))
    .map(normalizeSearchText)
    .filter(Boolean)
  const tokens = normalizedFields.flatMap((field) => field.split(' '))
  const compactQuery = compactSearchText(query)
  const compactFields = normalizedFields.map((field) => field.replace(/\s/g, ''))
  if (compactFields.some((field) => field.includes(compactQuery))) {
    return { score: 2000 + compactQuery.length, isFuzzy: false }
  }

  const phoneticQuery = normalizePhoneticSearchText(query)
  const phoneticFields = normalizedFields.map(normalizePhoneticSearchText)
  if (phoneticFields.some((field) => field.includes(phoneticQuery))) {
    return { score: 1500 + phoneticQuery.length, isFuzzy: true }
  }

  let score = 0
  let isFuzzy = false

  for (const word of words) {
    if (normalizedFields.some((field) => field.includes(word))) {
      score += 1000
      continue
    }
    if (word.length < 4) return undefined

    const phoneticWord = normalizePhoneticSearchText(word)
    if (tokens.some((token) => normalizePhoneticSearchText(token).includes(phoneticWord))) {
      score += 500
      isFuzzy = true
      continue
    }

    const maxDistance = word.length <= 5 ? 1 : 2
    const bestDistance = tokens.reduce((best, token) => {
      const phoneticToken = normalizePhoneticSearchText(token)
      if (Math.abs(phoneticToken.length - phoneticWord.length) > maxDistance) return best
      return Math.min(best, getEditDistance(phoneticWord, phoneticToken, maxDistance))
    }, maxDistance + 1)
    if (bestDistance > maxDistance) return undefined
    score += 100 - bestDistance * 10
    isFuzzy = true
  }
  return { score, isFuzzy }
}

function getTodayDateKey() {
  const { year, month, day } = getManilaDateTimeParts(new Date())
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function mergeSearchResults<T extends { id: number }>(...groups: readonly (readonly T[])[]) {
  const results = new Map<number, T>()
  for (const group of groups) {
    for (const item of group) {
      if (!results.has(item.id)) results.set(item.id, item)
    }
  }
  return [...results.values()]
}

function filterAndRankSearchResults<T>(
  items: readonly T[],
  query: string,
  getFields: (item: T) => readonly (string | null | undefined)[],
  fallbackItems: readonly T[] = [],
) {
  if (!query) return { items: [...items], mode: 'none' as const }
  const collectMatches = (source: readonly T[]) => {
    const exact: { item: T; index: number; score: number }[] = []
    const fuzzy: { item: T; index: number; score: number }[] = []
    source.forEach((item, index) => {
      const match = getSearchMatchScore(query, getFields(item))
      if (!match) return
      const result = { item, index, score: match.score }
      if (match.isFuzzy) fuzzy.push(result)
      else exact.push(result)
    })
    return { exact, fuzzy }
  }
  const sortMatches = (matches: { item: T; index: number; score: number }[]) => matches
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item)
  const scopedMatches = collectMatches(items)
  if (scopedMatches.exact.length > 0) {
    return { items: sortMatches(scopedMatches.exact), mode: 'exact' as const }
  }
  if (scopedMatches.fuzzy.length > 0) {
    return { items: sortMatches(scopedMatches.fuzzy), mode: 'closest' as const }
  }
  const broaderMatches = collectMatches(fallbackItems)
  const broadMatches = [...broaderMatches.exact, ...broaderMatches.fuzzy]
  if (broadMatches.length > 0) {
    return { items: sortMatches(broadMatches), mode: 'closest' as const }
  }
  return {
    items: [...fallbackItems],
    mode: fallbackItems.length > 0 ? 'fallback' as const : 'none' as const,
  }
}

function getSearchNotice(mode: 'none' | 'exact' | 'closest' | 'fallback', query: string, availableLabel: string) {
  if (mode === 'closest') return `Showing closest matches for "${query.trim()}"`
  if (mode === 'fallback') return `No exact matches for "${query.trim()}" — showing available ${availableLabel}`
  return null
}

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
    <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1" role="group" aria-label="Categories">
      <button
        type="button"
        aria-pressed={selectedValues.length === 0}
        onClick={() => onChange(multi ? [] : undefined)}
        className={cn(
          'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          selectedValues.length === 0
            ? 'border-foreground bg-foreground text-background shadow-card'
            : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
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
            'h-9 shrink-0 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            isSelected(category)
              ? 'border-foreground bg-foreground text-background shadow-card'
              : 'border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground',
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
  const { open: openPostJob } = usePostJobModal()
  const { data: systemSettings } = useSystemSettings()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<ExploreTab>(() => {
    const requested = searchParams.get('tab') as ExploreTab | null
    return requested && EXPLORE_TAB_ORDER.includes(requested) ? requested : lastExploreTab
  })
  // The tab lives in the URL so history back (and links like /explore?tab=merchant) land on it.
  useEffect(() => {
    lastExploreTab = tab
    if (searchParams.get('tab') !== tab) {
      setSearchParams((params) => {
        params.set('tab', tab)
        return params
      }, { replace: true })
    }
  }, [tab, searchParams, setSearchParams])
  const activeTabRef = useRef(tab)
  const voiceSearchSourceTabRef = useRef<ExploreTab>(tab)
  const [isVoiceSearching, setIsVoiceSearching] = useState(false)
  const [voiceSearchError, setVoiceSearchError] = useState<string | null>(null)
  const [micBlocked, setMicBlocked] = useState(false)
  const voiceSearchRecognitionRef = useRef<VoiceSearchRecognition | null>(null)
  const voiceSearchSilenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const voiceSearchStopRequestedRef = useRef(false)
  const voiceSearchSilenceNoticeShownRef = useRef(false)
  const [tabEnterFrom, setTabEnterFrom] = useState<'left' | 'right' | null>(null)
  const selectExploreTab = useCallback((nextTab: ExploreTab) => {
    if (nextTab !== activeTabRef.current) {
      setTabEnterFrom(EXPLORE_TAB_ORDER.indexOf(nextTab) > EXPLORE_TAB_ORDER.indexOf(activeTabRef.current) ? 'right' : 'left')
    }
    activeTabRef.current = nextTab
    if (voiceSearchRecognitionRef.current) voiceSearchSourceTabRef.current = nextTab
    setTab(nextTab)
  }, [])

  useEffect(() => {
    if (tab === 'merchant' && systemSettings?.merchantsEnabled === false) selectExploreTab('gigs')
    if (tab === 'services' && systemSettings?.servicesEnabled === false) selectExploreTab('gigs')
    if (tab === 'tricycle' && systemSettings?.tricycleEnabled === false) selectExploreTab('gigs')
    if (tab === 'properties' && systemSettings?.propertiesEnabled === false) selectExploreTab('gigs')
  }, [selectExploreTab, tab, systemSettings?.merchantsEnabled, systemSettings?.servicesEnabled, systemSettings?.tricycleEnabled, systemSettings?.propertiesEnabled])
  const [queries, setQueries] = useState<Record<ExploreTab, string>>({
    gigs: '',
    tricycle: '',
    gigsters: '',
    merchant: '',
    services: '',
    properties: '',
  })
  const [searchInputs, setSearchInputs] = useState<Record<ExploreTab, string>>({
    gigs: '',
    tricycle: '',
    gigsters: '',
    merchant: '',
    services: '',
    properties: '',
  })
  const query = searchInputs[tab]
  const deferredQuery = useDeferredValue(queries[tab])
  const searchQuery = normalizeSearchText(deferredQuery)

  // A submitted search that names another tab; resolved once the current tab's results are in.
  const [pendingTabIntent, setPendingTabIntent] = useState<{ sourceTab: ExploreTab; query: string; intent: ExploreTabIntent } | null>(null)

  function applySearchQuery(nextQuery: string, sourceTab: ExploreTab, isFinal = false) {
    const intent = findExploreTabIntent(nextQuery)
    if (intent && !isFinal && hasIncompleteTabKeywordPhrase(nextQuery, intent)) {
      setQueries((current) => ({ ...current, [sourceTab]: nextQuery }))
      setSearchInputs((current) => ({ ...current, [sourceTab]: nextQuery }))
      return
    }
    // Search the current tab first; only a submitted search may move to another tab.
    const cleanedQuery = queryForTab(nextQuery, sourceTab)
    setQueries((current) => ({ ...current, [sourceTab]: cleanedQuery }))
    setSearchInputs((current) => ({
      ...current,
      [sourceTab]: !isFinal && !cleanedQuery ? nextQuery : cleanedQuery,
    }))
    setPendingTabIntent(isFinal && intent && intent.tab !== sourceTab ? { sourceTab, query: nextQuery, intent } : null)
  }

  const [category, setCategory] = useState<JobCategory | undefined>()
  const [tricycleView, setTricycleView] = useState<'book' | 'drive'>('book')
  const [tricycleMode, setTricycleMode] = useState<TricycleModeFilter>('ALL')
  const [tricycleFilters, setTricycleFilters] = useState<TricycleFilters>(DEFAULT_TRICYCLE_FILTERS)
  const [merchantCategory, setMerchantCategory] = useState<MerchantCategory[] | undefined>()
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory | undefined>()
  const [propertyType, setPropertyType] = useState<PropertyType | undefined>()
  const todayKey = getTodayDateKey()
  const [stayCheckIn, setStayCheckIn] = useState('')
  const [stayCheckOut, setStayCheckOut] = useState('')
  const [stayGuests, setStayGuests] = useState(1)
  const [guestsSheetOpen, setGuestsSheetOpen] = useState(false)
  const [filters, setFilters] = useState<FeedFilters>({ minPay: undefined, availableDays: [], rateType: [], compensationTypes: [] })
  const [gigLocation, setGigLocation] = useState<LocationOption | null>(null)
  const [gigsterLocation, setGigsterLocation] = useState<LocationOption | null>(null)
  const [merchantLocation, setMerchantLocation] = useState<LocationOption | null>(null)
  const [serviceLocation, setServiceLocation] = useState<LocationOption | null>(null)
  const [gigsterSort, setGigsterSort] = useState<'recommended' | 'rating' | 'completed'>('recommended')
  const [inviteTargetGigster, setInviteTargetGigster] = useState<NearbyGigsterDTO | null>(null)
  const [detailGigster, setDetailGigster] = useState<NearbyGigsterDTO | null>(null)
  const [invitingGigId, setInvitingGigId] = useState<number | null>(null)
  const [appsByGig, setAppsByGig] = useState<Record<number, ApplicationDTO[]>>({})

  const { data: myJobsData } = useMyJobs()
  // Past-due scheduled gigs can't be done any more, so nobody should be invited to them.
  // A direct booking already belongs to one gigster, so it is not a gig to invite others to.
  const openGigs = useMemo(() => myJobsData?.content.filter((j) =>
    j.status === 'OPEN' && j.visibility !== 'DIRECT' && !isPastDue(j, new Date())) ?? [], [myJobsData])
  const refreshAll = useRefreshAll()
  const refreshFeeds = useRefreshFeeds()
  useBrowseRevalidate()

  useDocumentTitle('Explore')

  function clearVoiceSearchSilenceTimeout() {
    if (voiceSearchSilenceTimeoutRef.current !== null) {
      clearTimeout(voiceSearchSilenceTimeoutRef.current)
      voiceSearchSilenceTimeoutRef.current = null
    }
  }

  function stopVoiceSearch(dueToSilence = false) {
    clearVoiceSearchSilenceTimeout()
    const recognition = voiceSearchRecognitionRef.current
    if (!recognition || voiceSearchStopRequestedRef.current) return
    voiceSearchStopRequestedRef.current = true
    if (dueToSilence && !voiceSearchSilenceNoticeShownRef.current) {
      voiceSearchSilenceNoticeShownRef.current = true
      toast.info('Voice search stopped after 5 seconds of silence.')
    }
    recognition.stop()
  }

  function resetVoiceSearchSilenceTimeout(recognition: VoiceSearchRecognition) {
    clearVoiceSearchSilenceTimeout()
    voiceSearchSilenceTimeoutRef.current = setTimeout(() => {
      voiceSearchSilenceTimeoutRef.current = null
      if (voiceSearchRecognitionRef.current !== recognition || voiceSearchStopRequestedRef.current) return
      stopVoiceSearch(true)
    }, 5000)
  }

  useEffect(() => () => {
    clearVoiceSearchSilenceTimeout()
    const recognition = voiceSearchRecognitionRef.current
    voiceSearchRecognitionRef.current = null
    voiceSearchStopRequestedRef.current = true
    recognition?.abort()
  }, [])

  async function toggleVoiceSearch() {
    const activeRecognition = voiceSearchRecognitionRef.current
    if (activeRecognition) {
      stopVoiceSearch()
      return
    }

    const Recognition = getVoiceSearchRecognitionConstructor()
    if (!Recognition) {
      const message = 'Voice search is not supported in this browser. You can still type your search.'
      setVoiceSearchError(message)
      toast.error(message)
      return
    }

    // Prime microphone permission on mobile browsers, where SpeechRecognition
    // may otherwise report "not-allowed" even after the user granted access.
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
      } catch (error) {
        const blocked = error instanceof DOMException
          && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError' || error.name === 'SecurityError')
        const message = blocked
          ? 'Microphone access is blocked. Follow the steps to allow it, then try again.'
          : 'We could not access a microphone. Check your device, then try again.'
        setVoiceSearchError(message)
        setMicBlocked(blocked)
        toast.error(message)
        return
      }
    }

    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-PH'
    voiceSearchSourceTabRef.current = activeTabRef.current
    voiceSearchStopRequestedRef.current = false
    voiceSearchSilenceNoticeShownRef.current = false
    recognition.onstart = () => {
      if (voiceSearchRecognitionRef.current !== recognition || voiceSearchStopRequestedRef.current) return
      setVoiceSearchError(null)
      setIsVoiceSearching(true)
      resetVoiceSearchSilenceTimeout(recognition)
    }
    recognition.onresult = (event) => {
      if (voiceSearchRecognitionRef.current !== recognition) return
      const spokenQuery = normalizeVoiceSearchQuery(event.results)
      if (!spokenQuery) return
      if (!voiceSearchStopRequestedRef.current) resetVoiceSearchSilenceTimeout(recognition)
      const lastResult = event.results[event.results.length - 1]
      applySearchQuery(spokenQuery, voiceSearchSourceTabRef.current, lastResult[0].isFinal)
    }
    recognition.onerror = (event) => {
      if (voiceSearchRecognitionRef.current !== recognition) return
      clearVoiceSearchSilenceTimeout()
      voiceSearchRecognitionRef.current = null
      voiceSearchStopRequestedRef.current = false
      setIsVoiceSearching(false)
      if (event.error === 'no-speech') {
        if (!voiceSearchSilenceNoticeShownRef.current) {
          voiceSearchSilenceNoticeShownRef.current = true
          toast.info('Voice search stopped after 5 seconds of silence.')
        }
        return
      }
      if (event.error !== 'aborted') {
        const message = getVoiceSearchErrorMessage(event.error)
        setVoiceSearchError(message)
        toast.error(message)
      }
    }
    recognition.onend = () => {
      if (voiceSearchRecognitionRef.current !== recognition) return
      clearVoiceSearchSilenceTimeout()
      voiceSearchRecognitionRef.current = null
      voiceSearchStopRequestedRef.current = false
      setIsVoiceSearching(false)
    }
    voiceSearchRecognitionRef.current = recognition

    setVoiceSearchError(null)
    setIsVoiceSearching(true)
    try {
      recognition.start()
    } catch (error) {
      clearVoiceSearchSilenceTimeout()
      if (voiceSearchRecognitionRef.current === recognition) {
        voiceSearchRecognitionRef.current = null
      }
      voiceSearchStopRequestedRef.current = false
      setIsVoiceSearching(false)
      const message = error instanceof DOMException && error.name === 'NotAllowedError'
        ? getVoiceSearchErrorMessage('not-allowed')
        : getVoiceSearchErrorMessage('start-failed')
      setVoiceSearchError(message)
      toast.error(message)
    }
  }

  // Active location for each tab — null means "Any location" (no filter)
  const activeGigLocation = gigLocation
  const activeGigsterLocation = gigsterLocation
  const activeMerchantLocation = merchantLocation
  const activeServiceLocation = serviceLocation

  const jobSearchParams = tab === 'gigs' ? {
    q: searchQuery,
    category,
    ...filters,
    barangay: activeGigLocation?.barangay,
    city: activeGigLocation?.city,
  } : null
  const jobCandidateParams = jobSearchParams && searchQuery ? { ...jobSearchParams, q: '' } : null
  const jobFallbackParams = tab === 'gigs' && searchQuery ? { q: '', size: 50 } : null
  const { data, isLoading: jobSearchLoading, isValidating: jobsValidating, error: jobSearchError } = useJobSearch(jobSearchParams, { keepPreviousData: false })
  const {
    data: jobCandidateData,
    isLoading: jobCandidatesLoading,
    error: jobCandidatesError,
  } = useJobSearch(jobCandidateParams, { keepPreviousData: false })
  const {
    data: jobFallbackData,
    isLoading: jobFallbackLoading,
    error: jobFallbackError,
  } = useJobSearch(jobFallbackParams, { keepPreviousData: false })

  // The server caps a page at 50, so older gigs beyond page 0 need an explicit fetch.
  const [moreGigs, setMoreGigs] = useState<JobPostDTO[]>([])
  const [moreGigsPages, setMoreGigsPages] = useState(0)
  const [loadingMoreGigs, setLoadingMoreGigs] = useState(false)
  useEffect(() => {
    setMoreGigs([])
    setMoreGigsPages(0)
  }, [searchQuery, category, JSON.stringify(filters)])
  const jobTotalPages = data?.totalPages ?? 1
  const hasMoreGigs = Boolean(jobSearchParams) && moreGigsPages + 1 < jobTotalPages
  async function loadMoreGigs() {
    if (!jobSearchParams || loadingMoreGigs) return
    setLoadingMoreGigs(true)
    try {
      const next = await api.jobs.search({ ...jobSearchParams, page: moreGigsPages + 1 })
      setMoreGigs((current) => mergeSearchResults(current, next.content))
      setMoreGigsPages((current) => current + 1)
    } catch (cause) {
      toast.error('Could not load more gigs', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setLoadingMoreGigs(false)
    }
  }

  const {
    data: nearbyData,
    isLoading: nearbyLoading,
    isValidating: nearbyValidating,
    error: nearbyError,
  } = useNearbyGigsters(
    tab === 'gigsters'
      ? {
          category,
          barangay: activeGigsterLocation?.barangay,
          city: activeGigsterLocation?.city,
          anyLocation: activeGigsterLocation === null,
        }
      : null,
  )
  const {
    data: gigsterFallbackData,
    isLoading: gigsterFallbackLoading,
    error: gigsterFallbackError,
  } = useNearbyGigsters(tab === 'gigsters' && searchQuery ? { anyLocation: true } : null)
  const merchantSearchParams = tab === 'merchant' ? {
      q: searchQuery,
      categories: merchantCategory,
      barangay: activeMerchantLocation?.barangay,
      city: activeMerchantLocation?.city,
      size: 50,
    } : null
  const merchantCandidateParams = merchantSearchParams && searchQuery
    ? { ...merchantSearchParams, q: '' }
    : null
  const merchantFallbackParams = tab === 'merchant' && searchQuery ? { q: '', size: 50 } : null
  const {
    data: merchantData,
    isLoading: merchantSearchLoading,
    isValidating: merchantSearchValidating,
    error: merchantSearchError,
  } = useMerchants(merchantSearchParams, { keepPreviousData: false })
  const {
    data: merchantCandidateData,
    isLoading: merchantCandidatesLoading,
    error: merchantCandidatesError,
  } = useMerchants(merchantCandidateParams, { keepPreviousData: false })
  const {
    data: merchantFallbackData,
    isLoading: merchantFallbackLoading,
    error: merchantFallbackError,
  } = useMerchants(merchantFallbackParams, { keepPreviousData: false })

  const serviceSearchParams = tab === 'services' ? {
      q: searchQuery,
      category: serviceCategory,
      barangay: activeServiceLocation?.barangay,
      city: activeServiceLocation?.city,
      size: 50,
    } : null
  const serviceCandidateParams = serviceSearchParams && searchQuery
    ? { ...serviceSearchParams, q: '' }
    : null
  const serviceFallbackParams = tab === 'services' && searchQuery ? { q: '', size: 50 } : null
  const {
    data: serviceData,
    isLoading: serviceSearchLoading,
    isValidating: serviceSearchValidating,
    error: serviceSearchError,
  } = useServiceProviders(serviceSearchParams, { keepPreviousData: false })
  const {
    data: serviceCandidateData,
    isLoading: serviceCandidatesLoading,
    error: serviceCandidatesError,
  } = useServiceProviders(serviceCandidateParams, { keepPreviousData: false })
  const {
    data: serviceFallbackData,
    isLoading: serviceFallbackLoading,
    error: serviceFallbackError,
  } = useServiceProviders(serviceFallbackParams, { keepPreviousData: false })

  const propertySearchParams = tab === 'properties' ? {
      q: searchQuery,
      type: propertyType,
      checkIn: stayCheckIn || undefined,
      checkOut: stayCheckOut || undefined,
      guests: stayGuests > 1 ? stayGuests : undefined,
      size: 50,
    } : null
  const {
    data: propertyData,
    isLoading: propertiesLoading,
    error: propertiesError,
  } = useProperties(propertySearchParams, { keepPreviousData: false })
  const propertyResults = propertyData?.content ?? []

  const gigsters = nearbyData?.gigsters ?? []
  const merchantSearchResults = useMemo(() => filterAndRankSearchResults(
    mergeSearchResults(merchantData?.content ?? [], merchantCandidateData?.content ?? []),
    searchQuery,
    (merchant) => [
      merchant.name,
      merchant.tagline,
      merchant.barangay,
      merchant.city,
      ...(merchant.categories ?? []).flatMap((category) => [category, MERCHANT_CATEGORY_LABELS[category]]),
      ...(merchant.products ?? []).flatMap((product) => [product.name, product.description]),
    ],
    merchantFallbackData?.content ?? [],
  ), [merchantCandidateData?.content, merchantData?.content, merchantFallbackData?.content, searchQuery])
  const merchants = merchantSearchResults.items
  const merchantsLoading = merchantSearchLoading || merchantCandidatesLoading ||
    (Boolean(searchQuery) && !['exact', 'closest'].includes(merchantSearchResults.mode) && merchantFallbackLoading)
  const merchantsError = merchantSearchError ?? merchantCandidatesError ??
    (Boolean(searchQuery) && !['exact', 'closest'].includes(merchantSearchResults.mode) ? merchantFallbackError : undefined)
  const merchantsNotice = getSearchNotice(merchantSearchResults.mode, deferredQuery, 'stores')
  const providerSearchResults = useMemo(() => filterAndRankSearchResults(
    mergeSearchResults(serviceData?.content ?? [], serviceCandidateData?.content ?? []),
    searchQuery,
    (provider) => [
      provider.name,
      provider.bio,
      provider.barangay,
      provider.city,
      provider.category,
      SERVICE_CATEGORY_LABELS[provider.category],
      ...(provider.packages ?? []).flatMap((servicePackage) => [
        servicePackage.name,
        servicePackage.description,
        servicePackage.estimatedDuration,
      ]),
    ],
    serviceFallbackData?.content ?? [],
  ), [searchQuery, serviceCandidateData?.content, serviceData?.content, serviceFallbackData?.content])
  const providers = providerSearchResults.items
  const servicesLoading = serviceSearchLoading || serviceCandidatesLoading ||
    (Boolean(searchQuery) && !['exact', 'closest'].includes(providerSearchResults.mode) && serviceFallbackLoading)
  const servicesError = serviceSearchError ?? serviceCandidatesError ??
    (Boolean(searchQuery) && !['exact', 'closest'].includes(providerSearchResults.mode) ? serviceFallbackError : undefined)
  const servicesNotice = getSearchNotice(providerSearchResults.mode, deferredQuery, 'services')

  useEffect(() => {
    if (!inviteTargetGigster) {
      setAppsByGig({})
      return
    }
    let cancelled = false
    Promise.all(openGigs
      .filter((gig) => gig.sourceType === 'SERVICE' || gig.isScreened)
      .map(async (gig) => [gig.id, await api.jobs.applications(gig.id)] as const)).then((results) => {
      if (cancelled) return
      const map: Record<number, ApplicationDTO[]> = {}
      for (const [id, page] of results) map[id] = page.content
setAppsByGig(map)
     }).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [inviteTargetGigster, openGigs])
  const jobSearchResults = useMemo(() => filterAndRankSearchResults(
    mergeSearchResults(data?.content ?? [], moreGigs, jobCandidateData?.content ?? []),
    searchQuery,
    (job) => [
      job.title,
      job.description,
      job.category,
      CATEGORY_LABELS[job.category],
      job.barangay,
      job.city,
      job.landmark,
      job.sourceType,
      ...(job.orderItems?.flatMap((item) => [item.productName, item.notes]) ?? []),
    ],
    jobFallbackData?.content ?? [],
  ), [data?.content, moreGigs, jobCandidateData?.content, jobFallbackData?.content, searchQuery])
  const jobs = jobSearchResults.items
  const gigsLoading = jobSearchLoading || jobCandidatesLoading ||
    (Boolean(searchQuery) && !['exact', 'closest'].includes(jobSearchResults.mode) && jobFallbackLoading)
  const gigsError = jobSearchError ?? jobCandidatesError ??
    (Boolean(searchQuery) && !['exact', 'closest'].includes(jobSearchResults.mode) ? jobFallbackError : undefined)
  const gigsNotice = getSearchNotice(jobSearchResults.mode, deferredQuery, 'gigs')
  const urgentCount = jobs.filter((j) => j.timing === 'URGENT').length

  const gigsterSearchResults = useMemo(() => {
    const categoryMatches = gigsters.filter((gigster) => !category || gigster.skills.includes(category))
    return filterAndRankSearchResults(
      categoryMatches,
      searchQuery,
      (gigster) => [
        gigster.fullName,
        gigster.barangay,
        gigster.city,
        ...gigster.skills.flatMap((skill) => [skill, CATEGORY_LABELS[skill as JobCategory] ?? skill]),
      ],
      gigsterFallbackData?.gigsters ?? [],
    )
  }, [category, gigsters, gigsterFallbackData?.gigsters, searchQuery])
  const gigstersLoading = searchQuery
    ? !['exact', 'closest'].includes(gigsterSearchResults.mode) && gigsterFallbackLoading
    : nearbyLoading
  const gigstersError = searchQuery && !['exact', 'closest'].includes(gigsterSearchResults.mode)
    ? gigsterFallbackError
    : nearbyError
  const gigstersNotice = getSearchNotice(gigsterSearchResults.mode, deferredQuery, 'gigsters')

  const merchantsEnabled = systemSettings?.merchantsEnabled
  const servicesEnabled = systemSettings?.servicesEnabled
  const tricycleEnabled = systemSettings?.tricycleEnabled
  const hasMatches = (mode: string, count: number) => (mode === 'exact' || mode === 'closest' ? count : 0)
  // Tricycle results live inside TricycleTab, so a search there that names another tab moves on.
  const currentTabMatchCount =
    tab === 'gigs' ? hasMatches(jobSearchResults.mode, jobs.length) :
    tab === 'gigsters' ? hasMatches(gigsterSearchResults.mode, gigsterSearchResults.items.length) :
    tab === 'merchant' ? hasMatches(merchantSearchResults.mode, merchants.length) :
    tab === 'services' ? hasMatches(providerSearchResults.mode, providers.length) :
    tab === 'properties' ? propertyResults.length : 0
  const currentTabLoading =
    tab === 'gigs' ? gigsLoading :
    tab === 'gigsters' ? Boolean(gigstersLoading) :
    tab === 'merchant' ? merchantsLoading :
    tab === 'services' ? servicesLoading :
    tab === 'properties' ? propertiesLoading : false
  useEffect(() => {
    if (!pendingTabIntent) return
    if (pendingTabIntent.sourceTab !== tab) {
      setPendingTabIntent(null)
      return
    }
    if (deferredQuery !== queries[tab] || currentTabLoading) return
    // Same rule as the visible tab list: a tab turned off in System Settings is never a destination.
    const enabledTabs = EXPLORE_TAB_ORDER.filter((id) =>
      (id !== 'merchant' || merchantsEnabled !== false) &&
      (id !== 'services' || servicesEnabled !== false) &&
      (id !== 'tricycle' || tricycleEnabled !== false) &&
      (id !== 'properties' || systemSettings?.propertiesEnabled !== false))
    const nextTab = resolveSearchTab(tab, pendingTabIntent.intent, currentTabMatchCount, pendingTabIntent.query, enabledTabs)
    setPendingTabIntent(null)
    if (nextTab === tab) return
    const term = searchTermForTab(pendingTabIntent.query, pendingTabIntent.intent)
    setQueries((current) => ({ ...current, [tab]: '', [nextTab]: term }))
    setSearchInputs((current) => ({ ...current, [tab]: '', [nextTab]: term }))
    selectExploreTab(nextTab)
  }, [pendingTabIntent, tab, deferredQuery, queries, currentTabLoading, currentTabMatchCount, selectExploreTab,
    merchantsEnabled, servicesEnabled, tricycleEnabled, systemSettings?.propertiesEnabled])

  const GLOBAL_MEAN_RATING = gigsters.length
    ? gigsters.reduce((s, g) => s + g.ratingAverage, 0) / gigsters.length
    : 0
  const MIN_RATINGS = 10
  const bayesianRating = (g: NearbyGigsterDTO) => {
    const v = Math.max(g.completedGigs, 1)
    return (v / (v + MIN_RATINGS)) * g.ratingAverage + (MIN_RATINGS / (v + MIN_RATINGS)) * GLOBAL_MEAN_RATING
  }

  const filteredGigsters = useMemo(() => gigsterSearchResults.items
    .filter((g) => matchesGigsterFilters(g, filters))
    .sort((a, b) => {
      if (searchQuery) {
        const scoreA = getSearchMatchScore(searchQuery, [
          a.fullName, a.barangay, a.city, ...a.skills.flatMap((skill) => [skill, CATEGORY_LABELS[skill as JobCategory] ?? skill]),
        ])?.score ?? 0
        const scoreB = getSearchMatchScore(searchQuery, [
          b.fullName, b.barangay, b.city, ...b.skills.flatMap((skill) => [skill, CATEGORY_LABELS[skill as JobCategory] ?? skill]),
        ])?.score ?? 0
        if (scoreA !== scoreB) return scoreB - scoreA
      }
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
    }), [gigsterSearchResults.items, filters, searchQuery, gigsterSort, GLOBAL_MEAN_RATING])

  const exploreTabs: { id: ExploreTab; label: string; Icon: typeof Briefcase }[] = ([
    { id: 'gigs', label: 'Gigs', Icon: Briefcase },
    { id: 'gigsters', label: 'Gigsters', Icon: Users },
    { id: 'tricycle', label: 'Tricycle', Icon: Bike },
    { id: 'merchant', label: 'Merchant', Icon: Store },
    { id: 'services', label: 'Services', Icon: Wrench },
    { id: 'properties', label: 'Properties', Icon: Home },
  ] satisfies { id: ExploreTab; label: string; Icon: typeof Briefcase }[]).filter(({ id }) =>
    (id !== 'merchant' || systemSettings?.merchantsEnabled !== false) &&
    (id !== 'services' || systemSettings?.servicesEnabled !== false) &&
    (id !== 'tricycle' || systemSettings?.tricycleEnabled !== false) &&
    (id !== 'properties' || systemSettings?.propertiesEnabled !== false),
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

  // Facebook-style header: the upper header slides away while scrolling down and
  // returns only back at the top of the feed; the mode switcher stays pinned.
  const headerRef = useRef<HTMLElement>(null)
  const modeSwitcherRef = useRef<HTMLDivElement>(null)
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null)
  const [headerCollapsed, setHeaderCollapsed] = useState(false)
  const [headerFocused, setHeaderFocused] = useState(false)
  const [headerHideDistance, setHeaderHideDistance] = useState(0)
  const headerHideDistanceRef = useRef(0)
  const lastScrollTopRef = useRef(0)
  // Saved per tab in expanded-header coordinates, so restoring works in either header state.
  const tabScrollTopsRef = useRef(savedTabScrollTops)

  // A hidden header also gives up its layout space (negative margin), so a feed at the top
  // starts right under the pinned switcher instead of under an empty band.
  const headerHidden = headerCollapsed && !headerFocused
  const headerHiddenRef = useRef(false)
  const headerToggleTopRef = useRef(0)
  // Near the top the header pushes the feed as it moves; deeper down it slides over the feed.
  const headerPushesFeedRef = useRef(false)
  if (headerHidden !== headerHiddenRef.current) {
    const top = headerRef.current?.closest('main')?.scrollTop ?? 0
    headerToggleTopRef.current = top
    headerPushesFeedRef.current = top < headerHideDistance
  }
  useLayoutEffect(() => {
    if (headerHidden === headerHiddenRef.current) return
    headerHiddenRef.current = headerHidden
    const scroller = headerRef.current?.closest('main')
    if (!scroller) return
    if (!headerPushesFeedRef.current) {
      // The margin change moved the feed by the hide distance; scroll it back so nothing visibly jumps.
      const shift = headerHidden ? -headerHideDistanceRef.current : headerHideDistanceRef.current
      scroller.scrollTop = Math.max(0, headerToggleTopRef.current + shift)
    }
    lastScrollTopRef.current = scroller.scrollTop
  }, [headerHidden])

  useEffect(() => {
    const header = headerRef.current
    const switcher = modeSwitcherRef.current
    if (!header || !switcher) return
    const measure = () => {
      const distance = Math.max(0, switcher.offsetTop - PINNED_SWITCHER_GAP)
      headerHideDistanceRef.current = distance
      setHeaderHideDistance(distance)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  const headerCollapsedRef = useRef(false)
  // After a tab switch with the header hidden, only a deliberate pull-down may reveal it:
  // scroll restoration and short-content clamping must not.
  const revealLockedRef = useRef(false)
  const isSwipingRef = useRef(false)
  const collapseHeader = (collapsed: boolean) => {
    headerCollapsedRef.current = collapsed
    setHeaderCollapsed(collapsed)
  }

  useEffect(() => {
    const scroller = headerRef.current?.closest('main')
    if (!scroller) return
    let frame = 0
    let touchStart: { x: number; y: number } | null = null
    // Downward scroll since the user last scrolled up.
    let downTotal = 0
    lastScrollTopRef.current = scroller.scrollTop
    // We compensate the header's layout change ourselves; browser anchoring would double it.
    const previousAnchor = scroller.style.overflowAnchor
    scroller.style.overflowAnchor = 'none'
    const reveal = () => {
      revealLockedRef.current = false
      collapseHeader(false)
    }
    const update = () => {
      frame = 0
      const y = scroller.scrollTop
      tabScrollTopsRef.current[activeTabRef.current] = y + (headerHiddenRef.current ? headerHideDistanceRef.current : 0)
      // Sideways swipes and post-switch scroll jumps never move the header.
      if (isSwipingRef.current || revealLockedRef.current) {
        lastScrollTopRef.current = y
        downTotal = 0
        return
      }
      const delta = y - lastScrollTopRef.current
      lastScrollTopRef.current = y
      if (delta === 0) return
      if (delta < 0) {
        downTotal = 0
        // Facebook-style: scrolling up never brings the header back mid-feed, only at the top.
        if (headerCollapsedRef.current && y <= HEADER_NEAR_TOP) collapseHeader(false)
        return
      }
      downTotal += delta
      if (
        !headerCollapsedRef.current &&
        downTotal >= HEADER_HIDE_THRESHOLD &&
        y > Math.max(HEADER_HIDE_MIN_TOP, headerHideDistanceRef.current)
      ) {
        downTotal = 0
        collapseHeader(true)
      }
    }
    // Pulling down or wheeling up at the top reveals the header even when the feed can't scroll further.
    const pullAtTop = () => {
      if (headerCollapsedRef.current && scroller.scrollTop <= HEADER_NEAR_TOP) reveal()
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
      isSwipingRef.current = false
    }
    const onTouchMove = (event: TouchEvent) => {
      if (!touchStart) return
      const touch = event.touches[0]
      const dx = Math.abs(touch.clientX - touchStart.x)
      const dy = touch.clientY - touchStart.y
      if (!isSwipingRef.current && dx > HEADER_SCROLL_THRESHOLD && dx > Math.abs(dy)) isSwipingRef.current = true
      if (isSwipingRef.current || Math.abs(dy) <= dx) return
      // The user is scrolling now, so later scroll events are theirs, not tab-switch restoration.
      revealLockedRef.current = false
      // Finger dragging down = pulling the feed toward the top.
      if (dy > HEADER_PULL_THRESHOLD) pullAtTop()
    }
    const onTouchEnd = () => {
      touchStart = null
      isSwipingRef.current = false
      lastScrollTopRef.current = scroller.scrollTop
    }
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      revealLockedRef.current = false
      if (event.deltaY < 0) pullAtTop()
    }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    scroller.addEventListener('touchstart', onTouchStart, { passive: true })
    scroller.addEventListener('touchmove', onTouchMove, { passive: true })
    scroller.addEventListener('touchend', onTouchEnd, { passive: true })
    scroller.addEventListener('touchcancel', onTouchEnd, { passive: true })
    scroller.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      scroller.removeEventListener('touchstart', onTouchStart)
      scroller.removeEventListener('touchmove', onTouchMove)
      scroller.removeEventListener('touchend', onTouchEnd)
      scroller.removeEventListener('touchcancel', onTouchEnd)
      scroller.removeEventListener('wheel', onWheel)
      scroller.style.overflowAnchor = previousAnchor
      cancelAnimationFrame(frame)
    }
  }, [])

  // Each tab keeps its own scroll position; a hidden header stays hidden across switches.
  const isFirstTabRenderRef = useRef(true)
  useLayoutEffect(() => {
    const scroller = headerRef.current?.closest('main')
    if (!scroller) return
    if (isFirstTabRenderRef.current) {
      // Back from a detail page: return to where this tab was left (header starts expanded, so no offset).
      isFirstTabRenderRef.current = false
      scroller.scrollTop = tabScrollTopsRef.current[tab] ?? 0
      lastScrollTopRef.current = scroller.scrollTop
      return
    }
    if (headerCollapsedRef.current) revealLockedRef.current = true
    const hiddenOffset = headerHiddenRef.current ? headerHideDistanceRef.current : 0
    scroller.scrollTop = Math.max(0, (tabScrollTopsRef.current[tab] ?? 0) - hiddenOffset)
    lastScrollTopRef.current = scroller.scrollTop
  }, [tab])

  // Background refresh of cached feeds only (never during the first paint).
  const feedUpdating =
    tab === 'gigs' ? jobsValidating && Boolean(data)
      : tab === 'gigsters' ? nearbyValidating && Boolean(nearbyData)
        : tab === 'merchant' ? merchantSearchValidating && Boolean(merchantData)
          : tab === 'tricycle' ? false
            : serviceSearchValidating && Boolean(serviceData)

  // Background refresh bar appears only when a fetch is slow (e.g. cold start),
  // so fast responses never flash an indicator. It is absolutely placed in the
  // header, so showing it cannot shift the feed.
  const [showUpdating, setShowUpdating] = useState(false)
  useEffect(() => {
    if (!feedUpdating) {
      setShowUpdating(false)
      return
    }
    const timer = setTimeout(() => setShowUpdating(true), 800)
    return () => clearTimeout(timer)
  }, [feedUpdating])

  return (
    <PullToRefresh onRefresh={refreshFeeds} className="flex flex-col">
      <header
        ref={headerRef}
        // Search input or keyboard focus keeps it open; focus restored after closing a dialog does not.
        onFocus={(event) => {
          setHeaderFocused(event.target.id === 'explore-search' || event.target.matches(':focus-visible'))
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHeaderFocused(false)
        }}
        style={
          headerHidden
            ? { transform: `translateY(-${headerHideDistance}px)`, marginBottom: -headerHideDistance }
            : undefined
        }
        className={cn(
          'sticky top-0 z-30 flex flex-col gap-2 border-b border-border/80 bg-background/85 px-4 pb-2 backdrop-blur-xl duration-300 ease-out motion-reduce:transition-none',
          headerPushesFeedRef.current ? 'transition-[transform,margin-bottom]' : 'transition-transform',
        )}
      >
        <div className="flex h-12 shrink-0 items-center justify-between gap-2">
          <Link
            to="/explore"
            aria-label="Kanto Jobs home"
            className="shrink-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo size="sm" />
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <>
                <GigCoinBadge showLabel={true} className="min-w-0" />
                <Link to="/profile" aria-label="Your profile" className="shrink-0 rounded-full">
                  <UserAvatar user={user} />
                </Link>
              </>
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
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <form
              className="relative min-w-0"
              onSubmit={(event) => {
                event.preventDefault()
                applySearchQuery(query, tab, true)
              }}
            >
              <label htmlFor="explore-search" className="sr-only">Search gigs</label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
               <Input
                id="explore-search"
                type="search"
                value={query}
                maxLength={500}
                spellCheck={false}
                onChange={(e) => {
                  setVoiceSearchError(null)
                  applySearchQuery(e.target.value, tab)
                }}
                placeholder={
                  isVoiceSearching ? 'Listening...' :
                  tab === 'gigs' ? 'Search linis, tutor, raket...' :
                  tab === 'tricycle' ? 'Search pasakay, pabili, padeliver...' :
                  tab === 'gigsters' ? 'Search gigsters...' :
                  tab === 'merchant' ? 'Search stores and products...' : 'Search service providers...'
                }
                className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-card pl-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <FeatureTutorialModal
                tutorialId="voice-search"
                title="Voice Search"
                description="Find local results by speaking naturally."
                steps={VOICE_SEARCH_TUTORIAL_STEPS}
                autoShow
                triggerLabel=""
                triggerAriaLabel="How voice search works"
                triggerIcon={HelpCircle}
                triggerClassName="absolute top-1/2 right-11 z-10 h-9 w-9 min-h-[36px] min-w-[36px] -translate-y-1/2 rounded-lg border border-border bg-card p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
              />
               <div className="absolute top-1/2 right-1 -translate-y-1/2 flex shrink-0 items-center gap-1">
                {query && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Clear search"
                    className="min-h-[36px] min-w-[36px] shrink-0 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={() => applySearchQuery('', tab)}
                  >
                    <X className="size-4.5" aria-hidden="true" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={isVoiceSearching ? 'Stop voice search' : 'Start voice search'}
                  aria-pressed={isVoiceSearching}
                  aria-describedby="explore-voice-search-status"
                  title={isVoiceSearching ? 'Stop voice search' : voiceSearchError ?? 'Start voice search'}
                  className={cn(
                    'relative min-h-[36px] min-w-[36px] rounded-lg',
                    isVoiceSearching
                      ? 'border-2 border-destructive bg-destructive text-white shadow-md shadow-destructive/25 ring-4 ring-destructive/30 hover:bg-destructive/90'
                      : voiceSearchError
                        ? 'border border-destructive bg-destructive/10 text-destructive ring-1 ring-destructive/30 hover:bg-destructive/20'
                        : 'border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                  onClick={toggleVoiceSearch}
                >
                  <Mic className="size-4.5" aria-hidden="true" />
                  {isVoiceSearching && (
                    <span
                      className="absolute top-1 right-1 size-2 animate-pulse rounded-full bg-white ring-2 ring-white/40"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              </div>
              <span id="explore-voice-search-status" className="sr-only" role="status" aria-live="polite">
                {isVoiceSearching ? 'Listening for a search query' : voiceSearchError ?? ''}
              </span>
              <MicPermissionDialog open={micBlocked} onOpenChange={setMicBlocked} onRetry={() => void toggleVoiceSearch()} />
            </form>
          </div>
          {tab === 'tricycle' ? (
            tricycleView === 'drive' ? (
              <div className="shrink-0">
                <TricycleFilterButton filters={tricycleFilters} onChange={setTricycleFilters} />
              </div>
            ) : (
              // Holds the filter button's width so the search box doesn't resize between Book and Drive.
              <div className="size-11 shrink-0" aria-hidden="true" />
            )
          ) : tab === 'properties' ? (
            // Stay search has no filter sheet yet; keep the width so the search box doesn't jump between tabs.
            <div className="size-11 shrink-0" aria-hidden="true" />
          ) : <div className="shrink-0">
            <FilterButton
              filters={filters}
              onChange={setFilters}
              mode={tab === 'merchant' || tab === 'services' ? 'catalog' : tab}
              location={
                tab === 'gigsters' ? activeGigsterLocation :
                tab === 'merchant' ? activeMerchantLocation :
                tab === 'services' ? activeServiceLocation : activeGigLocation
              }
              category={category}
              onCategoryChange={setCategory}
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
          </div>}
        </div>
        <div
          ref={modeSwitcherRef}
          className="-mx-4 grid border-b border-border px-4"
          style={{ gridTemplateColumns: `repeat(${exploreTabs.length}, minmax(0, 1fr))` }}
        >
          {exploreTabs.map(({ id, label, Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectExploreTab(id)}
                aria-pressed={active}
                className={cn(
                  'group relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 px-0 pt-1 pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  active ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-[0.6rem] transition-[background-color,color,transform,scale,box-shadow] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                    active
                      ? 'bg-emerald-500/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.7)] dark:bg-emerald-400/15 dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]'
                      : 'group-hover:bg-muted group-hover:text-foreground group-active:scale-90',
                  )}
                >
                  <Icon className="size-5 shrink-0" strokeWidth={active ? 2 : 1.6} aria-hidden="true" />
                </span>
                <span
                  className={cn(
                    'w-full truncate text-center text-[10px] leading-none tracking-[-0.02em] transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                    active ? 'font-bold' : 'font-medium',
                  )}
                >
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute bottom-0 left-1/2 h-[2.5px] w-6 -translate-x-1/2 origin-center rounded-t-full bg-emerald-600 transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-emerald-400',
                    active ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0',
                  )}
                />
              </button>
            )
          })}
        </div>
        <div
          className={cn(
            'grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
            headerHidden ? 'pointer-events-none grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
          )}
        >
        <div className="min-h-0">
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
        ) : tab === 'services' ? (
          <CatalogCategoryPills
            value={serviceCategory}
            labels={SERVICE_CATEGORY_LABELS}
            categories={SERVICE_CATEGORIES}
            onChange={(value) => setServiceCategory(Array.isArray(value) ? value[0] : value)}
          />
        ) : tab === 'properties' ? (
          <CatalogCategoryPills
            value={propertyType}
            labels={PROPERTY_TYPE_LABELS}
            categories={PROPERTY_TYPES}
            onChange={(value) => setPropertyType(Array.isArray(value) ? value[0] : value)}
          />
        ) : tab === 'tricycle' ? (
          <TricycleHeaderRow view={tricycleView} onViewChange={setTricycleView} mode={tricycleMode} onModeChange={setTricycleMode} />
        ) : null}
        </div>
        </div>
        {showUpdating ? (
          <span
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 animate-pulse bg-primary/70"
          >
            <span className="sr-only">Updating…</span>
          </span>
        ) : null}
      </header>

      <div
        key={tab}
        className={cn(
          'flex flex-col',
          tabEnterFrom && 'animate-in fade-in duration-200 ease-out motion-reduce:animate-none',
          tabEnterFrom === 'right' && 'slide-in-from-right-6',
          tabEnterFrom === 'left' && 'slide-in-from-left-6',
        )}
        onTouchStart={(event) => {
          const target = event.target as Element
          const touch = event.touches[0]
          swipeStartRef.current =
            event.touches.length === 1 &&
            // Portaled modals/drawers bubble through React but live outside this node.
            event.currentTarget.contains(target) &&
            !target.closest('[role="dialog"], [role="alertdialog"]') &&
            !startsInHorizontalScroller(target, event.currentTarget)
              ? { x: touch.clientX, y: touch.clientY }
              : null
        }}
        onTouchEnd={(event) => {
          const start = swipeStartRef.current
          swipeStartRef.current = null
          if (!start) return
          const touch = event.changedTouches[0]
          const deltaX = touch.clientX - start.x
          const deltaY = touch.clientY - start.y
          if (Math.abs(deltaX) <= SWIPE_MIN_DISTANCE || Math.abs(deltaX) <= Math.abs(deltaY) * 1.5) return
          const index = exploreTabs.findIndex(({ id }) => id === tab)
          const next = exploreTabs[index + (deltaX < 0 ? 1 : -1)]
          if (next) selectExploreTab(next.id)
        }}
        onTouchCancel={() => {
          swipeStartRef.current = null
        }}
      >
      {tab === 'gigs' ? (
        <section aria-labelledby="feed-heading" className="flex flex-col gap-3 px-4 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="feed-heading" className="shrink-0 text-[15px] font-bold whitespace-nowrap tracking-tight">
              {gigsLoading
                ? 'Finding gigs...'
                : jobs.length === 1
                  ? '1 gig'
                  : `${jobs.length} gigs`}
            </h2>
            {urgentCount > 0 ? (
              <span className="inline-flex items-center whitespace-nowrap rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                {`⚡ ${urgentCount} urgent today`}
              </span>
            ) : null}
          </div>

          {gigsNotice && (
            <p role="status" aria-live="polite" className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {gigsNotice}
            </p>
          )}
          {gigsError && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {gigsError.message}
            </p>
          )}
          {gigsLoading ? (
            <>
              <JobCardSkeleton />
              <JobCardSkeleton />
              <JobCardSkeleton />
            </>
          ) : jobs.length === 0 ? (
            gigsError ? null : <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No gigs match yet</p>
              <p className="text-sm text-muted-foreground">Try another category or barangay, or post your own.</p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-3 pb-4">
                {jobs.map((job) => (
                  <li key={job.id}>
                    <JobCard job={job} />
                  </li>
                ))}
              </ul>
              {hasMoreGigs ? (
                <Button
                  variant="outline"
                  className="mx-auto mb-4"
                  onClick={() => void loadMoreGigs()}
                  disabled={loadingMoreGigs}
                >
                  {loadingMoreGigs ? 'Loading…' : 'Load more gigs'}
                </Button>
              ) : null}
            </>
          )}
        </section>
      ) : tab === 'gigsters' ? (
        <section aria-labelledby="gigsters-heading" className="flex flex-col gap-3 px-4 pt-4">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <h2 id="gigsters-heading" className="min-w-0 flex-1 truncate text-base font-extrabold">
              {gigstersLoading
                ? 'Finding gigsters...'
                : filteredGigsters.length === 1
                ? '1 gigster'
                : `${filteredGigsters.length} gigsters`}
            </h2>
            <Select
              items={GIGSTER_SORT_OPTIONS}
              value={gigsterSort}
              onValueChange={(value) => setGigsterSort((value as 'recommended' | 'rating' | 'completed') ?? 'recommended')}
            >
              <SelectTrigger aria-label="Sort gigsters" className="h-10 max-w-[58vw] shrink-0 rounded-2xl px-3 text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {GIGSTER_SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {gigstersNotice && (
            <p role="status" aria-live="polite" className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {gigstersNotice}
            </p>
          )}
          {gigstersError && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {gigstersError.message}
            </p>
          )}
          {gigstersLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Looking for available gigsters…</p>
          ) : filteredGigsters.length === 0 ? (
            gigstersError ? null : <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <SearchX className="size-8 text-muted-foreground" aria-hidden="true" />
              {/* Filters can hide every gigster the barangay search found; say which one it is. */}
              <p className="font-semibold">{gigsters.length > 0 ? 'No gigsters match your filters' : 'No gigsters in this barangay yet'}</p>
              <p className="text-sm text-muted-foreground">
                {gigsters.length > 0 ? 'Clear a filter or change the category.' : 'Try another barangay or category, or check back later.'}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {filteredGigsters.map((g) => (
                <li key={g.id}>
                  <GigsterCard
                    gigster={g}
                    onOpen={() => setDetailGigster(g)}
                    onInvite={user ? () => setInviteTargetGigster(g) : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : tab === 'tricycle' ? (
        <TricycleTab
          view={tricycleView}
          mode={tricycleMode}
          filters={tricycleFilters}
        />
      ) : tab === 'merchant' ? (
        <section aria-labelledby="merchant-heading" className="flex flex-col gap-3 px-4 pt-4">
          <h2 id="merchant-heading" className="text-base font-extrabold">
            {merchantsLoading ? 'Finding stores...' : `${merchants.length} stores nearby`}
          </h2>
          {merchantsNotice && (
            <p role="status" aria-live="polite" className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {merchantsNotice}
            </p>
          )}
          {merchantsError && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {merchantsError.message}
            </p>
          )}
          {merchantsLoading ? (
            <>
              <MerchantCardSkeleton />
              <MerchantCardSkeleton />
            </>
          ) : merchants.length === 0 ? (
            merchantsError ? null : <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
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
      ) : tab === 'properties' ? (
        <section aria-labelledby="properties-heading" className="flex flex-col gap-3 px-4 pt-4">
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 [&_button[aria-label='Clear selected date']]:right-1 [&_button[aria-label='Clear selected date']]:size-5">
              <DatePicker
                aria-label="Check-in date"
                value={stayCheckIn}
                onChange={(next) => {
                  setStayCheckIn(next)
                  // A check-out on or before the new check-in is not a valid stay.
                  if (next && stayCheckOut && stayCheckOut <= next) setStayCheckOut('')
                }}
                placeholder="Check-in"
                min={todayKey}
                className="h-9 min-h-9 gap-1.5 rounded-full border-border px-2.5 pr-6 text-[11px] font-semibold [&>svg]:hidden"
              />
            </div>
            <div className="min-w-0 flex-1 [&_button[aria-label='Clear selected date']]:right-1 [&_button[aria-label='Clear selected date']]:size-5">
              <DatePicker
                aria-label="Check-out date"
                value={stayCheckOut}
                onChange={setStayCheckOut}
                placeholder="Check-out"
                min={stayCheckIn || todayKey}
                className="h-9 min-h-9 gap-1.5 rounded-full border-border px-2.5 pr-6 text-[11px] font-semibold [&>svg]:hidden"
              />
            </div>
            <button
              type="button"
              onClick={() => setGuestsSheetOpen(true)}
              aria-haspopup="dialog"
              aria-label={`Guests: ${stayGuests}`}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-[11px] font-semibold outline-none transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] motion-reduce:transition-none"
            >
              <span className="text-muted-foreground">Guests</span>
              <span className="tabular-nums text-foreground">{stayGuests}</span>
            </button>
          </div>
          <h2 id="properties-heading" className="text-base font-extrabold">
            {propertiesLoading ? 'Finding stays...' : `${propertyResults.length} places to stay`}
          </h2>
          {propertiesError && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {propertiesError.message}
            </p>
          )}
          {propertiesLoading ? (
            <>
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
            </>
          ) : propertyResults.length === 0 ? (
            propertiesError ? null : <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <BedDouble className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-semibold">No places to stay match yet</p>
              <p className="text-sm text-muted-foreground">Try another type or different dates.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3 pb-4">
              {propertyResults.map((property) => (
                <li key={property.id}>
                  <PropertyCard property={property} dates={{ checkIn: stayCheckIn, checkOut: stayCheckOut }} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-labelledby="services-heading" className="flex flex-col gap-3 px-4 pt-4">
          <h2 id="services-heading" className="text-base font-extrabold">
            {servicesLoading ? 'Finding providers...' : `${providers.length} service providers nearby`}
          </h2>
          {servicesNotice && (
            <p role="status" aria-live="polite" className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {servicesNotice}
            </p>
          )}
          {servicesError && (
            <p role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              {servicesError.message}
            </p>
          )}
          {servicesLoading ? (
            <>
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
              <ServiceCardSkeleton />
            </>
          ) : providers.length === 0 ? (
            servicesError ? null : <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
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
      </div>

      {detailGigster && (
        <GigsterDetailSheet
          gigster={detailGigster}
          onClose={() => setDetailGigster(null)}
          onInvite={user ? (g) => {
            setDetailGigster(null)
            setInviteTargetGigster(g)
          } : undefined}
        />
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
                <Button
                  className="mt-2"
                  onClick={() => {
                    setInviteTargetGigster(null)
                    openPostJob()
                  }}
                >
                  Post a Gig
                </Button>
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
                              <span className="font-bold text-success-ink">{formatPay(gig.amount, gig.compensationType)}</span>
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

      <BottomSheetModal isOpen={guestsSheetOpen} onClose={() => setGuestsSheetOpen(false)} title="Guests">
        <div className="flex flex-col gap-4 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-sunken/70 p-2">
            <button
              type="button"
              onClick={() => setStayGuests((current) => Math.max(1, current - 1))}
              disabled={stayGuests <= 1}
              aria-label="Remove one guest"
              className="flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground outline-none transition-[transform,background-color,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:opacity-35 motion-reduce:transition-none"
            >
              <Minus className="size-5" aria-hidden="true" />
            </button>
            <div className="min-w-0 text-center">
              <p aria-live="polite" className="text-2xl font-bold tabular-nums text-foreground">{stayGuests}</p>
              <p className="text-xs text-muted-foreground">{stayGuests === 1 ? 'guest' : 'guests'}</p>
            </div>
            <button
              type="button"
              onClick={() => setStayGuests((current) => Math.min(MAX_STAY_GUESTS, current + 1))}
              disabled={stayGuests >= MAX_STAY_GUESTS}
              aria-label="Add one guest"
              className="flex size-11 items-center justify-center rounded-xl border border-border bg-card text-foreground outline-none transition-[transform,background-color,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:opacity-35 motion-reduce:transition-none"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2" role="group" aria-label="Quick guest counts">
            {[1, 2, 3, 4, 5].map((count) => (
              <button
                key={count}
                type="button"
                aria-pressed={stayGuests === count}
                onClick={() => setStayGuests(count)}
                className={cn(
                  'h-11 rounded-xl border text-sm font-semibold tabular-nums outline-none transition-[background-color,color,border-color,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:ring-2 focus-visible:ring-ring active:scale-95 motion-reduce:transition-none',
                  stayGuests === count
                    ? 'border-emerald-600/30 bg-emerald-500/12 font-bold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-400'
                    : 'border-border bg-card text-foreground hover:bg-muted',
                )}
              >
                {count}
              </button>
            ))}
          </div>
          <Button className="h-11 w-full font-bold" onClick={() => setGuestsSheetOpen(false)}>
            Done
          </Button>
        </div>
      </BottomSheetModal>

    </PullToRefresh>
  )
}
