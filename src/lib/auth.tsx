import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { resyncPushSubscription, unsubscribeFromPush } from '@/lib/push'
import { isPublicFeedKey } from '@/lib/swr-cache'
import { api } from '@/services/api'
import { AUTH_CHANGED_EVENT, tokenStorage } from '@/services/token'
import type { AuthResponse, UserDTO } from '@/types'

interface AuthContextValue {
  user: UserDTO | null
  isLoading: boolean
  isAuthenticated: boolean
  signIn: (response: AuthResponse) => Promise<void>
  signOut: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function subscribe(callback: () => void) {
  window.addEventListener(AUTH_CHANGED_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(AUTH_CHANGED_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export const ME_KEY = '/users/me'

export function AuthProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(subscribe, tokenStorage.get)
  const { mutate, cache } = useSWRConfig()
  const { data: user, isLoading } = useSWR(token ? [ME_KEY, token] : null, () => api.users.me(), {
    shouldRetryOnError: false,
  })

  const signIn = useCallback(
    async (response: AuthResponse) => {
      tokenStorage.set(response.accessToken)
      await mutate([ME_KEY, response.accessToken], response.user, { revalidate: false })
      // /users/me carries the home pin; the auth response does not, so fetch it once.
      void mutate([ME_KEY, response.accessToken])
    },
    [mutate],
  )

  // User-scoped entries are memory-only; public browse feeds stay cached for instant loads.
  const clearPrivateCache = useCallback(() => {
    void mutate((key: string) => !isPublicFeedKey(key), undefined, { revalidate: false })
    // SWR's filter mutate skips `$inf$` (useSWRInfinite) keys, so clear those explicitly.
    for (const key of Array.from(cache.keys())) {
      if (key.startsWith('$inf$')) void mutate(key, undefined, { revalidate: false })
    }
  }, [mutate, cache])

  const signOut = useCallback(() => {
    // Only an explicit sign-out drops this device's push subscription (a 401/expiry keeps it). Capture the
    // token first so the server DELETE runs as the departing user.
    const departingToken = tokenStorage.get()
    tokenStorage.clear()
    clearPrivateCache()
    void unsubscribeFromPush(departingToken)
  }, [clearPrivateCache])

  // Drop user data on sign-out, session expiry or an account switch (token change).
  const previousToken = useRef(token)
  useEffect(() => {
    if (previousToken.current && previousToken.current !== token) clearPrivateCache()
    previousToken.current = token
  }, [token, clearPrivateCache])

  // A session started: point this browser's existing push subscription (if any) at the signed-in user.
  const userId = token ? user?.id : undefined
  useEffect(() => {
    if (userId != null) void resyncPushSubscription()
  }, [token, userId])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: token ? (user ?? null) : null,
      isLoading: Boolean(token) && isLoading,
      isAuthenticated: Boolean(token && user),
      signIn,
      signOut,
    }),
    [token, user, isLoading, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
