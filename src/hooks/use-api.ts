import useSWR, { unstable_serialize, useSWRConfig, type Key, type SWRConfiguration } from 'swr'
import useSWRInfinite, { unstable_serialize as serializeInfinite } from 'swr/infinite'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/lib/auth'
import { hasPushSubscription } from '@/lib/push'
import { isPublicFeedKey } from '@/lib/swr-cache'
import { api } from '@/services/api'
import { AUTH_CHANGED_EVENT } from '@/services/token'
import type {
  CatalogSearchParams,
  Page,
  ChatMessageDTO,
  NotificationDTO,
  JobSearchParams,
  PropertySearchParams,
  StayStatus,
  SearchNearbyGigstersRequest,
  RiderHistoryItem,
  RiderHistoryParams,
} from '@/types'

const CHAT_UPDATE_EVENT = 'kanto:chat-update'

/** Open-chat poll: pushes already trigger an instant refetch, so polling is only the safety net. */
const CHAT_POLL_MS = 3_000
const CHAT_POLL_WITH_PUSH_MS = 10_000

/** Background polling cadence for live gig/application views. Never runs while hidden. */
const LIVE_REFRESH_INTERVAL = 25_000
const liveRefreshInterval = () => (document.hidden ? 0 : LIVE_REFRESH_INTERVAL)

/**
 * Exponential backoff for live views, pausing entirely while the tab is hidden.
 * On return, useVisibilityRevalidate resumes immediately.
 */
const retryWhenVisible: SWRConfiguration['onErrorRetry'] = (_error, _key, _config, revalidate, options) => {
  if (document.hidden) return
  setTimeout(() => void revalidate(options), Math.min(30_000, 1_000 * 2 ** options.retryCount))
}

/**
 * Freshness window for public browse feeds. A feed remounted inside it (tab switch)
 * reuses the cached page with no request. mutate() deletes SWR's in-flight marker,
 * so pull-to-refresh and post-mutation refreshes still force a fetch.
 */
const BROWSE_FRESH_FOR = 45_000

export function useRefreshFeeds() {
  const { mutate } = useSWRConfig()
  return useCallback(() => mutate((key) => isPublicFeedKey(key)), [mutate])
}

export function useBrowseRevalidate() {
  const { mutate } = useSWRConfig()
  useEffect(() => {
    let lastRun = 0
    const maybeRevalidate = () => {
      if (document.hidden) return
      if (Date.now() - lastRun < BROWSE_FRESH_FOR) return
      lastRun = Date.now()
      void mutate((key) => isPublicFeedKey(key))
    }
    document.addEventListener('visibilitychange', maybeRevalidate)
    window.addEventListener('focus', maybeRevalidate)
    return () => {
      document.removeEventListener('visibilitychange', maybeRevalidate)
      window.removeEventListener('focus', maybeRevalidate)
    }
  }, [mutate])
}

/** Immediately revalidate a key when the tab becomes visible again (e.g. returning from another window). */
function useVisibilityRevalidate(key: Key) {
  const { mutate } = useSWRConfig()
  useEffect(() => {
    if (key == null) return
    const onVisible = () => {
      if (!document.hidden) void mutate(key)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [key, mutate])
}

export function useJobSearch(params: JobSearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  const full: JobSearchParams | null = params ? { ...params, size: 50 } : null
  return useSWR(full ? ['/jobs', full] : null, () => api.jobs.search(full!), {
    keepPreviousData: options.keepPreviousData ?? true,
    dedupingInterval: BROWSE_FRESH_FOR,
  })
}

export function useJob(id: number) {
  return useSWR(Number.isFinite(id) ? ['/jobs/:id', id] : null, () => api.jobs.getById(id))
}

const TERMINAL_ORDER_STATUSES = new Set(['DELIVERED', 'REJECTED_BY_MERCHANT', 'CANCELLED', 'EXPIRED'])
const ORDER_REFRESH_MS = 15_000
/** Poll an order every 15 s until it reaches a terminal status; never while the tab is hidden. */
const orderRefreshInterval = (order?: { status: string }) =>
  document.hidden || (order && TERMINAL_ORDER_STATUSES.has(order.status)) ? 0 : ORDER_REFRESH_MS

const liveOrderOptions = { refreshInterval: liveRefreshInterval, onErrorRetry: retryWhenVisible }

export function useMerchantOrder(id: number | null | undefined) {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated && id != null && Number.isFinite(id) ? ['/merchant-orders/:id', id] : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.merchantOrders.get(id!), {
    refreshInterval: orderRefreshInterval,
    revalidateOnFocus: true,
    onErrorRetry: retryWhenVisible,
  })
}

/** Road line + ETA for an order with a rider; a failed request just leaves the map as it was. */
export function useOrderRoute(id: number | null | undefined, enabled: boolean) {
  const { isAuthenticated } = useAuth()
  const key = enabled && isAuthenticated && id != null && Number.isFinite(id) ? ['/merchant-orders/:id/route', id] : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.merchantOrders.route(id!), {
    refreshInterval: () => orderRefreshInterval(),
    revalidateOnFocus: true,
    onErrorRetry: retryWhenVisible,
  })
}

/** The caller's own delivery orders. */
export function useMyRiderOrders() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/rider-orders/mine' : null
  useVisibilityRevalidate(key)
  return useSWR(
    key,
    async () => {
      const delivery = await api.merchantOrders.mine()
      return { delivery: delivery.content }
    },
    { ...liveOrderOptions, revalidateOnFocus: true },
  )
}

/** Orders for the caller's own store. Pass false for non-merchants. */
export function useStoreOrders(enabled = true) {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated && enabled ? '/merchant-orders/store' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.merchantOrders.store(), { ...liveOrderOptions, revalidateOnFocus: true })
}

export function useDeliveryQuote(from: { lat: number; lng: number } | null, to: { lat: number; lng: number } | null) {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated && from && to ? ['/rider-orders/quote', from.lat, from.lng, to.lat, to.lng] : null
  return useSWR(key, () => api.riderOrders.quote(from!, to!), { keepPreviousData: true, shouldRetryOnError: false })
}

export function useCodStatus(total: number) {
  const { isAuthenticated } = useAuth()
  return useSWR(isAuthenticated ? ['/rider-orders/cod-status', total] : null, () => api.riderOrders.codStatus(total), {
    keepPreviousData: true,
    shouldRetryOnError: false,
  })
}

/** 404 (no application yet) surfaces as an error. */
export function useMyPartnerRider() {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? '/partner-riders/me' : null
  return useSWR(key, () => api.partnerRiders.mine(), { shouldRetryOnError: false, revalidateOnFocus: true })
}

/** Every open delivery (no distance limit). Coordinates only sort it nearest first, so null until known is fine. */
export function useAvailableRiderJobs(enabled: boolean, lat: number | null, lng: number | null) {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated && enabled ? ['/rider/jobs/available', lat?.toFixed(3) ?? null, lng?.toFixed(3) ?? null] : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.riderJobs.available(lat ?? undefined, lng ?? undefined), { ...liveOrderOptions, revalidateOnFocus: true })
}

export function useActiveRiderJobs(enabled = true) {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated && enabled ? '/rider/jobs/active' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.riderJobs.active(), { ...liveOrderOptions, revalidateOnFocus: true })
}

const RIDER_HISTORY_PAGE_SIZE = 20

/** Rider delivery summary for a period; unaffected by search, status or paging. */
export function useRiderSummary(params: Pick<RiderHistoryParams, 'from' | 'to' | 'payment'>, enabled = true) {
  const { isAuthenticated } = useAuth()
  return useSWR(isAuthenticated && enabled ? ['/rider/jobs/summary', params] : null, () => api.riderJobs.summary(params), { keepPreviousData: true })
}

/** Rider delivery history, one page per "Load more". */
export function useRiderHistory(params: Omit<RiderHistoryParams, 'page' | 'size'>, enabled = true) {
  const { isAuthenticated } = useAuth()
  const on = isAuthenticated && enabled
  const swr = useSWRInfinite<Page<RiderHistoryItem>>(
    (page, prev) => // Page is serialised VIA_DTO (no top-level `last`), so a short page marks the end.
    (!on || (prev && prev.content.length < RIDER_HISTORY_PAGE_SIZE) ? null : ['/rider/jobs/history', params, page]),
    ([, p, page]) => api.riderJobs.history({ ...(p as typeof params), page: page as number, size: RIDER_HISTORY_PAGE_SIZE }),
    { revalidateFirstPage: true },
  )
  const { data, size, setSize } = swr
  const last = data?.[data.length - 1]
  return {
    ...swr,
    items: data?.flatMap((p) => p.content) ?? [],
    hasMore: last != null && last.content.length === RIDER_HISTORY_PAGE_SIZE,
    loadMore: () => void setSize((n) => n + 1),
    isLoadingMore: data != null && size > data.length,
  }
}

export function useMerchants(params: CatalogSearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  return useSWR(params ? ['/merchants', params] : null, () => api.merchants.search(params!), {
    keepPreviousData: options.keepPreviousData ?? true,
    dedupingInterval: BROWSE_FRESH_FOR,
  })
}

export function useMerchant(id: number) {
  return useSWR(Number.isFinite(id) ? ['/merchants/:id', id] : null, () => api.merchants.getById(id))
}

export function useMyMerchant() {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? '/merchants/me' : null
  return useSWR(key, () => api.merchants.mine(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

export function useServiceProviders(params: CatalogSearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  return useSWR(params ? ['/service-providers', params] : null, () => api.serviceProviders.search(params!), {
    keepPreviousData: options.keepPreviousData ?? true,
    dedupingInterval: BROWSE_FRESH_FOR,
  })
}

export function useServiceProvider(id: number | null) {
  return useSWR(id != null && Number.isFinite(id) ? ['/service-providers/:id', id] : null, () => api.serviceProviders.getById(id!))
}

export function useMyServiceProvider() {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? '/service-providers/me' : null
  return useSWR(key, () => api.serviceProviders.mine(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

export function useProperties(params: PropertySearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  return useSWR(params ? ['/properties', params] : null, () => api.properties.search(params!), {
    keepPreviousData: options.keepPreviousData ?? true,
    dedupingInterval: BROWSE_FRESH_FOR,
  })
}

export function useProperty(id: number | null, dates?: { checkIn?: string; checkOut?: string }) {
  return useSWR(
    id != null && Number.isFinite(id) ? ['/properties/:id', id, dates ?? null] : null,
    () => api.properties.getById(id!, dates),
    { keepPreviousData: true },
  )
}

export function useMyProperties() {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? '/properties/mine' : null
  return useSWR(key, () => api.properties.mine(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

export function useMyStays(params: { role?: 'guest' | 'owner'; status?: StayStatus } = {}) {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? ['/stays/mine', params] : null
  return useSWR(key, () => api.stays.mine(params), {
    revalidateOnFocus: true,
  })
}

export function useStay(id: number | null) {
  return useSWR(id != null && Number.isFinite(id) ? ['/stays/:id', id] : null, () => api.stays.getById(id!))
}

export function useMyGigsterServices() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/users/me/gigster-services' : null
  return useSWR(key, () => api.users.myGigsterServices(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

/** Nearby gigsters discoverable from the caller's current location (backend-backed). */
export function useNearbyGigsters(req: SearchNearbyGigstersRequest | null) {
  return useSWR(req ? ['/jobs/search-nearby-gigsters', req] : null, () => api.jobs.searchNearbyGigsters(req!), {
    dedupingInterval: BROWSE_FRESH_FOR,
  })
}

export function useMyJobs() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/jobs/mine' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.jobs.mine(0, 20), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
    onErrorRetry: retryWhenVisible,
  })
}

export function useJobApplications(jobId: number, enabled: boolean) {
  const key = enabled ? ['/jobs/:id/applications', jobId] : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.jobs.applications(jobId), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
    onErrorRetry: retryWhenVisible,
  })
}

export function useMyApplications() {
  const { isAuthenticated, user } = useAuth()
  // Admins are not marketplace users; the API refuses them.
  const key = isAuthenticated && user?.role !== 'ADMIN' ? '/applications/mine' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.applications.mine(), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
    onErrorRetry: retryWhenVisible,
  })
}

export function useUserReviews(userId: number | undefined) {
  return useSWR(userId ? ['/users/:id/reviews', userId] : null, () => api.users.reviews(userId!))
}

/** The review I wrote for this job (null until I rate it). */
export function useMyJobReview(jobId: number | undefined) {
  return useSWR(jobId ? ['/jobs/:id/reviews/mine', jobId] : null, () => api.jobs.myReview(jobId!))
}

export const CHAT_THREADS_KEY = '/chat/threads'

/** Inbox list. Polls so new messages and unread counts stay live. */
export function useChatThreads(options?: { refreshInterval?: number }) {
  const { isAuthenticated } = useAuth()
  const { mutate } = useSWRConfig()
  const baseInterval = options?.refreshInterval ?? 15_000

  useEffect(() => {
    if (!isAuthenticated) return
    const handler = () => void mutate(CHAT_THREADS_KEY)
    window.addEventListener(CHAT_UPDATE_EVENT, handler)
    const onFocus = () => void mutate(CHAT_THREADS_KEY)
    const onVisibility = () => { if (!document.hidden) void mutate(CHAT_THREADS_KEY) }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener(CHAT_UPDATE_EVENT, handler)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [isAuthenticated, mutate])

  const { user } = useAuth()
  return useSWR(isAuthenticated && user?.role !== 'ADMIN' ? CHAT_THREADS_KEY : null, () => api.chat.threads(), {
    refreshInterval: () => (document.hidden ? 0 : baseInterval),
    revalidateOnFocus: true,
  })
}

/** One thread by id; unlike the Inbox list it also returns closed threads. */
export function useChatThread(threadId: number | null) {
  return useSWR(threadId ? ['/chat/threads/:id', threadId] : null, () => api.chat.thread(threadId!))
}

/**
 * The service worker posts `kanto:push` to open tabs when a web push arrives. Refetch now rather than
 * waiting for the next poll; polling stays as the safety net when pushes are dropped.
 */
/** Order keys refreshed the moment an order push arrives or the tab becomes visible again. */
const ORDER_KEY_ROOTS = new Set([
  '/merchant-orders/:id',
  '/merchant-orders/:id/route',
  '/merchant-orders/store',
  '/rider-orders/mine',
  '/rider/jobs/active',
  '/rider/jobs/available',
  '/rider/jobs/summary',
])

/** SWR serialises array keys as `@"/merchant-orders/:id",#id:31`. */
function orderKeyRoot(key: unknown): string {
  if (Array.isArray(key)) return orderKeyRoot(key[0])
  if (typeof key !== 'string') return ''
  if (key.startsWith('/')) return key
  const quoted = key.match(/^@("(?:[^"\\]|\\.)*")/)
  if (!quoted) return ''
  try {
    const root = JSON.parse(quoted[1])
    return typeof root === 'string' ? root : ''
  } catch {
    return ''
  }
}

function isOrderKey(key: unknown): boolean {
  return ORDER_KEY_ROOTS.has(orderKeyRoot(key))
}

export function usePushRefresh() {
  const { mutate } = useSWRConfig()
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'kanto:push') return
      if (e.data.kind === 'chat') window.dispatchEvent(new CustomEvent(CHAT_UPDATE_EVENT))
      void mutate((key) => isOrderKey(key))
      void mutate(NOTIFICATIONS_UNREAD_KEY)
      void mutate(serializeInfinite(notificationsKey))
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [mutate])
}

export const NOTIFICATIONS_UNREAD_KEY = '/notifications/unread-count'
const NOTIFICATIONS_PAGE_SIZE = 20 // matches the size api.notifications.list requests
const notificationsKey = (page: number) => ['/notifications', page]

/** Alerts badge. Polls like useChatThreads; off for admins and logged-out users. */
export function useUnreadNotificationCount(options?: { refreshInterval?: number }) {
  const { isAuthenticated, user } = useAuth()
  const key = isAuthenticated && user?.role !== 'ADMIN' ? NOTIFICATIONS_UNREAD_KEY : null
  const baseInterval = options?.refreshInterval ?? 15_000
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.notifications.unreadCount(), {
    refreshInterval: () => (document.hidden ? 0 : baseInterval),
    revalidateOnFocus: true,
  })
}

/** Notifications list, newest first, one page per "Load more". */
export function useNotifications() {
  const { isAuthenticated, user } = useAuth()
  const enabled = isAuthenticated && user?.role !== 'ADMIN'
  useVisibilityRevalidate(enabled ? serializeInfinite(notificationsKey) : null)
  const swr = useSWRInfinite<Page<NotificationDTO>>(
    // The backend serialises Page VIA_DTO (no top-level `last`), so a short page marks the end.
    (page, prev) => (!enabled || (prev && prev.content.length < NOTIFICATIONS_PAGE_SIZE) ? null : notificationsKey(page)),
    ([, page]) => api.notifications.list(page as number),
    { revalidateAll: true, revalidateOnFocus: true },
  )
  const { data, size, setSize } = swr
  const last = data?.[data.length - 1]
  return {
    ...swr,
    notifications: data?.flatMap((p) => p.content) ?? [],
    hasMore: last != null && last.content.length === NOTIFICATIONS_PAGE_SIZE,
    loadMore: () => void setSize((n) => n + 1),
    isLoadingMore: data != null && size > data.length,
  }
}

/**
 * Conversation messages. Polls incrementally with `afterId` so a long thread is not
 * re-downloaded on every tick, and appends only what is new.
 */
export function useChatMessages(threadId: number | null) {
  const { mutate, cache } = useSWRConfig()
  const key = threadId ? ['/chat/threads/:id/messages', threadId] : null

  const [pushOn, setPushOn] = useState(false)
  useEffect(() => {
    const check = () => void hasPushSubscription().then(setPushOn)
    check()
    window.addEventListener(AUTH_CHANGED_EVENT, check)
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, check)
  }, [])

  useEffect(() => {
    if (!threadId) return
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      // Push events carry no thread id; the incremental afterId fetch makes a spare refetch cheap.
      if (detail?.applicationId == null || detail.applicationId === threadId) {
        void mutate(key)
      }
    }
    window.addEventListener(CHAT_UPDATE_EVENT, handler)
    const onVisibility = () => { if (!document.hidden) void mutate(key) }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener(CHAT_UPDATE_EVENT, handler)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [threadId, mutate])

  return useSWR(
    key,
    async () => {
      const cached = (key ? cache.get(unstable_serialize(key))?.data : undefined) as ChatMessageDTO[] | undefined
      const lastId = cached?.length ? cached[cached.length - 1].id : undefined
      const fresh = await api.chat.messages(threadId!, lastId)
      if (!cached?.length) return fresh
      // An id at or below the cached tail means the server sent a full window again.
      if (fresh.length === 0) return cached
      if (fresh[0].id <= lastId!) return fresh
      return [...cached, ...fresh]
    },
    {
      refreshInterval: () => (document.hidden ? 0 : pushOn ? CHAT_POLL_WITH_PUSH_MS : CHAT_POLL_MS),
      revalidateOnFocus: true,
    },
  )
}

/** Revalidates every cached query after a write. Small app, so a broad refresh keeps things simple. */
export function useRefreshAll() {
  const { mutate } = useSWRConfig()
  return useCallback(() => mutate(() => true), [mutate])
}

export function useCrossTabRevalidation(revalidate: () => void) {
  useEffect(() => {
    window.addEventListener('storage', revalidate)
    window.addEventListener('focus', revalidate)
    return () => {
      window.removeEventListener('storage', revalidate)
      window.removeEventListener('focus', revalidate)
    }
  }, [revalidate])
}
