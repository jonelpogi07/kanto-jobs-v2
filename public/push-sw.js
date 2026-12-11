// Web push handlers, pulled into the generated Workbox service worker via workbox.importScripts.

// Only same-origin paths: "/x" yes; "//host", "/\host" and absolute URLs no.
function safeLink(link) {
  return typeof link === 'string' && /^\/(?![/\\])/.test(link) && !link.includes('\\') ? link : '/notifications'
}

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = (event.data && event.data.json()) || {}
  } catch {
    payload = {}
  }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'Kanto-Jobs'
  const body = typeof payload.body === 'string' ? payload.body : 'You have a new notification.'
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-192x192.png',
        data: { link: safeLink(payload.link) },
      }),
      notifyClients(payload),
    ]),
  )
})

// Tell open tabs something changed so they refetch now instead of waiting for the next poll.
async function notifyClients(payload) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const message = { type: 'kanto:push', kind: typeof payload.kind === 'string' ? payload.kind : '', link: safeLink(payload.link) }
  windows.forEach((c) => c.postMessage(message))
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = safeLink(event.notification.data && event.notification.data.link)
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((c) => new URL(c.url).origin === self.location.origin)
      if (client) {
        try {
          await client.focus()
          await client.navigate(link)
          return
        } catch {
          // navigate() fails for clients this SW does not control; fall through to a new window
        }
      }
      await self.clients.openWindow(link)
    })(),
  )
})
