const STORAGE_KEY = 'kanto:swr-cache:v1'

/**
 * Only public browse feeds are persisted. User-scoped and transactional keys
 * (me, my gigs, applications, chat, balances) always come from the network.
 */
const PUBLIC_ROOTS = new Set([
  '/jobs',
  '/jobs/search-nearby-gigsters',
  '/merchants',
  '/service-providers',
  '/api/v1/settings',
])

type Snapshot = { savedAt: number; entries: Record<string, any> }

/** SWR 2.5 serializes array keys as `@"/jobs",#size:50,...`; the first arg is the route. */
function keyRoot(key: string): string {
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

/**
 * Accepts a serialized cache key, an array key, or mutate's filter argument
 * (`[key, fetcher, config]`), which nests the array key one level deeper.
 */
export function isPublicFeedKey(key: unknown): boolean {
  if (Array.isArray(key)) return isPublicFeedKey(key[0])
  return typeof key === 'string' && PUBLIC_ROOTS.has(keyRoot(key))
}

function readSnapshot(): Snapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Snapshot
    return parsed && typeof parsed === 'object' && parsed.entries ? parsed : null
  } catch {
    return null
  }
}

export function clearPersistedFeedCache() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage can be blocked (private mode / quota)
  }
}

/**
 * SWR cache seeded synchronously from localStorage so cached feeds render on
 * first paint while SWR revalidates in the background.
 */
export function createPersistentCache(): Map<string, any> {
  const snapshot = readSnapshot()
  let saveTimer: ReturnType<typeof setTimeout> | null = null
  const save = () => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveTimer = null
      try {
        const entries: Record<string, any> = {}
        for (const [key, value] of cache) {
          if (value !== undefined && isPublicFeedKey(key)) entries[key] = value
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), entries }))
      } catch {
        // quota or private mode: keep running memory-only
      }
    }, 300)
  }

  class PersistentFeedCache extends Map<string, any> {
    set(key: string, value: any) {
      super.set(key, value)
      save()
      return this
    }
    delete(key: string) {
      const removed = super.delete(key)
      save()
      return removed
    }
    clear() {
      super.clear()
      save()
    }
  }

  const cache = new PersistentFeedCache()
  for (const [key, value] of Object.entries(snapshot?.entries ?? {})) {
    if (isPublicFeedKey(key)) cache.set(key, value)
  }
  return cache
}
