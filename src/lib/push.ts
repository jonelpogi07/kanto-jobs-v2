import { api } from '@/services/api'

/** False on iOS Safari outside an installed PWA, and on browsers without Web Push. */
export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = (value + '='.repeat((4 - (value.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

/** Set when the user turns phone notifications off on this device, so a sign-in does not turn them back on. */
const PUSH_OFF_KEY = 'kanto:push-off'

export function setPushOptOut(off: boolean): void {
  try {
    if (off) localStorage.setItem(PUSH_OFF_KEY, '1')
    else localStorage.removeItem(PUSH_OFF_KEY)
  } catch {
    // storage blocked: the toggle still works for this session
  }
}

function pushOptedOut(): boolean {
  try {
    return localStorage.getItem(PUSH_OFF_KEY) === '1'
  } catch {
    return false
  }
}

/** Why the last subscribeToPush() returned 'unavailable', for the opt-in card (shown so a failure can be diagnosed). */
export let lastPushError = ''

/** Call only from a user gesture (click): it may show the browser's permission prompt. Never throws. */
export async function subscribeToPush(): Promise<'subscribed' | 'denied' | 'unavailable'> {
  const fail = (why: string) => {
    lastPushError = why
    return 'unavailable' as const
  }
  try {
    if (!isPushSupported()) return fail('This browser has no web push.')
    let publicKey: string
    try {
      publicKey = (await api.push.publicKey()).publicKey
    } catch (e) {
      return fail(`Server key request failed: ${e instanceof Error ? e.message : e}`)
    }
    if (!publicKey) return fail('Push is not configured on the server.')
    // Already 'granted' (e.g. after a sign-out removed the old subscription): no prompt needed.
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'denied'
    // .ready never resolves when no service worker is registered (dev server), so cap the wait.
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ])
    if (!reg) return fail('The app service worker is not running. Close and reopen the app.')
    const options = { userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) }
    let sub: PushSubscription
    try {
      sub = await reg.pushManager.subscribe(options)
    } catch (e) {
      // A subscription made with an older server key blocks a new one: drop it and retry once.
      const old = await reg.pushManager.getSubscription()
      if (!old) {
        // AbortError = the phone could not reach Google's push service (Brave, no Play Services, DNS ad-blocker, VPN)
        const hint = e instanceof Error && e.name === 'AbortError'
          ? " This phone or browser can't reach Google's push service. Try Chrome, update Google Play Services, or turn off VPN / Private DNS ad-blockers."
          : ''
        return fail(`Browser push service refused: ${e instanceof Error ? `${e.name}: ${e.message}` : e}.${hint}`)
      }
      await old.unsubscribe()
      sub = await reg.pushManager.subscribe(options)
    }
    try {
      setPushOptOut(false)
      return (await saveSubscription(sub)) ? 'subscribed' : fail('The browser gave an incomplete subscription.')
    } catch (e) {
      return fail(`Saving the subscription failed: ${e instanceof Error ? e.message : e}`)
    }
  } catch (e) {
    return fail(e instanceof Error ? `${e.name}: ${e.message}` : String(e))
  }
}

async function saveSubscription(sub: PushSubscription): Promise<boolean> {
  const { endpoint, keys } = sub.toJSON()
  if (!endpoint || !keys?.p256dh || !keys.auth) return false
  await api.push.subscribe({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } })
  return true
}

/**
 * On session start: points this browser's subscription at whoever is signed in now (the server moves an existing
 * endpoint to the caller). Sign-out drops the subscription, so when notifications are allowed and the user has not
 * turned them off on this device, a new one is made. Never prompts, never throws.
 */
export async function resyncPushSubscription(): Promise<void> {
  try {
    if (!isPushSupported() || Notification.permission !== 'granted') return
    // getRegistration(), not .ready: .ready never resolves when no SW is registered (e.g. dev server)
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (sub) await saveSubscription(sub)
    else if (!pushOptedOut()) await subscribeToPush() // permission is granted, so no prompt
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
