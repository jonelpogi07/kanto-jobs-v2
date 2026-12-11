import { api } from '@/services/api'

/** False on iOS Safari outside an installed PWA, and on browsers without Web Push. */
export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

/** Call only from a user gesture (click): it may show the browser's permission prompt. Never throws. */
export async function subscribeToPush(): Promise<'subscribed' | 'denied' | 'unavailable'> {
  try {
    if (!isPushSupported()) return 'unavailable'
    const { publicKey } = await api.push.publicKey()
    if (!publicKey) return 'unavailable'
    // Already 'granted' (e.g. after a sign-out removed the old subscription): no prompt needed.
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'denied'
    // .ready never resolves when no service worker is registered (dev server), so cap the wait.
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ])
    if (!reg) return 'unavailable'
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) })
    return (await saveSubscription(sub)) ? 'subscribed' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}

async function saveSubscription(sub: PushSubscription): Promise<boolean> {
  const { endpoint, keys } = sub.toJSON()
  if (!endpoint || !keys?.p256dh || !keys.auth) return false
  await api.push.subscribe({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } })
  return true
}

/**
 * On session start: re-registers this browser's existing subscription to whoever is signed in now (the server
 * moves an existing endpoint to the caller). Never prompts, never creates a subscription, never throws.
 */
export async function resyncPushSubscription(): Promise<void> {
  try {
    if (!isPushSupported() || Notification.permission !== 'granted') return
    // getRegistration(), not .ready: .ready never resolves when no SW is registered (e.g. dev server)
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (sub) await saveSubscription(sub)
  } catch {
    // best effort
  }
}

/**
 * Best effort: tells the server to forget this device (as the user owning `token`, which may already be
 * cleared from storage), then drops the browser subscription even if that request fails or takes over 2s.
 * Never throws; no-op without push support, a registration or a subscription.
 */
export async function unsubscribeFromPush(token?: string | null): Promise<void> {
  try {
    if (!isPushSupported()) return
    // getRegistration(), not .ready: .ready never resolves when no SW is registered (e.g. dev server)
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (!sub) return
    try {
      await Promise.race([
        api.push.unsubscribe(sub.endpoint, token ?? undefined),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ])
    } catch {
      // server unreachable or rejected: the browser-side unsubscribe below still stops delivery
    }
    await sub.unsubscribe()
  } catch {
    // best effort
  }
}

/** True when this browser already has a push subscription. Never throws. */
export async function hasPushSubscription(): Promise<boolean> {
  try {
    if (!isPushSupported()) return false
    // On a cold start the SW may not be registered yet, so getRegistration() alone says "no subscription"
    // and the opt-in card reappears. .ready waits for it, capped because it never resolves without a SW.
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ])
    return !!(reg && (await reg.pushManager.getSubscription()))
  } catch {
    return false
  }
}
