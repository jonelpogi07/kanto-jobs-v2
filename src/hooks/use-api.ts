import useSWR, { unstable_serialize, useSWRConfig, type Key } from 'swr'
import { useCallback, useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { api } from '@/services/api'
import type { CatalogSearchParams, ChatMessageDTO, JobSearchParams, SearchNearbyGigstersRequest } from '@/types'

const CHAT_UPDATE_EVENT = 'kanto:chat-update'

/** Background polling cadence for live gig/application views (slower while the tab is hidden). */
const LIVE_REFRESH_INTERVAL = 8_000
const HIDDEN_REFRESH_INTERVAL = 60_000
const liveRefreshInterval = () => (document.hidden ? HIDDEN_REFRESH_INTERVAL : LIVE_REFRESH_INTERVAL)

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
  })
}

export function useJob(id: number) {
  return useSWR(Number.isFinite(id) ? ['/jobs/:id', id] : null, () => api.jobs.getById(id))
}

export function useMerchants(params: CatalogSearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  return useSWR(params ? ['/merchants', params] : null, () => api.merchants.search(params!), {
    keepPreviousData: options.keepPreviousData ?? true,
  })
}

export function useMerchant(id: number) {
  return useSWR(Number.isFinite(id) ? ['/merchants/:id', id] : null, () => api.merchants.getById(id))
}

export function useMyMerchant() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/merchants/me' : null
  return useSWR(key, () => api.merchants.mine(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

export function useServiceProviders(params: CatalogSearchParams | null, options: { keepPreviousData?: boolean } = {}) {
  return useSWR(params ? ['/service-providers', params] : null, () => api.serviceProviders.search(params!), {
    keepPreviousData: options.keepPreviousData ?? true,
  })
}

export function useServiceProvider(id: number | null) {
  return useSWR(id != null && Number.isFinite(id) ? ['/service-providers/:id', id] : null, () => api.serviceProviders.getById(id!))
}

export function useMyServiceProvider() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/service-providers/me' : null
  return useSWR(key, () => api.serviceProviders.mine(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
  })
}

/** Nearby gigsters discoverable from the caller's current location (backend-backed). */
export function useNearbyGigsters(req: SearchNearbyGigstersRequest | null) {
  return useSWR(req ? ['/jobs/search-nearby-gigsters', req] : null, () => api.jobs.searchNearbyGigsters(req!))
}

export function useMyJobs() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/jobs/mine' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.jobs.mine(), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useJobApplications(jobId: number, enabled: boolean) {
  const key = enabled ? ['/jobs/:id/applications', jobId] : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.jobs.applications(jobId), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useMyApplications() {
  const { isAuthenticated } = useAuth()
  const key = isAuthenticated ? '/applications/mine' : null
  useVisibilityRevalidate(key)
  return useSWR(key, () => api.applications.mine(), {
    refreshInterval: liveRefreshInterval,
    revalidateOnFocus: true,
  })
}

export function useUserReviews(userId: number | undefined) {
  return useSWR(userId ? ['/users/:id/reviews', userId] : null, () => api.users.reviews(userId!))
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

  return useSWR(isAuthenticated ? CHAT_THREADS_KEY : null, () => api.chat.threads(), {
    refreshInterval: () => (document.hidden ? 60_000 : baseInterval),
    revalidateOnFocus: true,
  })
}

/**
 * Conversation messages. Polls incrementally with `afterId` so a long thread is not
 * re-downloaded on every tick, and appends only what is new.
 */
export function useChatMessages(threadId: number | null) {
  const { mutate, cache } = useSWRConfig()
  const key = threadId ? ['/chat/threads/:id/messages', threadId] : null

  useEffect(() => {
    if (!threadId) return
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail?.applicationId === threadId) {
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
      refreshInterval: () => (document.hidden ? 30_000 : 3_000),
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
