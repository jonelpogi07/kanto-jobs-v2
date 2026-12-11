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
    if ((await Notification.requestPermission()) !== 'granted') return 'denied'
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) })
    const { endpoint, keys } = sub.toJSON()
    if (!endpoint || !keys?.p256dh || !keys.auth) return 'unavailable'
    await api.push.subscribe({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } })
    return 'subscribed'
  } catch {
    return 'unavailable'
  }
}

/** Best effort: drops the browser subscription and tells the server. Never throws. */
export async function unsubscribeFromPush(): Promise<void> {
  try {
    if (!isPushSupported()) return
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
    if (!sub) return
    await sub.unsubscribe()
    await api.push.unsubscribe(sub.endpoint)
  } catch {
    // best effort
  }
}

/** True when this browser already has a push subscription. Never throws. */
export async function hasPushSubscription(): Promise<boolean> {
  try {
    if (!isPushSupported()) return false
    // getRegistration(), not .ready: .ready never resolves when no SW is registered (e.g. dev server)
    const reg = await navigator.serviceWorker.getRegistration()
    return !!(reg && (await reg.pushManager.getSubscription()))
  } catch {
    return false
  }
}
