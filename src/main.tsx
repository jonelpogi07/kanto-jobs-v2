import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SWRConfig } from 'swr'
import { registerSW } from 'virtual:pwa-register'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProvider } from '@/context/ThemeContext'
import { AccentProvider } from '@/context/AccentContext'
import { AuthProvider } from '@/lib/auth'
import { createPersistentCache } from '@/lib/swr-cache'
import { App } from './App'
import '@flaticon/flaticon-uicons/css/solid/rounded.css'
import './index.css'

// Seeded synchronously from localStorage so cached browse feeds paint on first render.
const swrCache = createPersistentCache()

let refreshing = false

registerSW({
  immediate: true,
  onNeedRefresh() {
    if (refreshing) return
    refreshing = true
    // New SW detected; reload once it takes control
    window.location.reload()
  },
})

// Periodic update check when the app regains focus
if ('serviceWorker' in navigator) {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      navigator.serviceWorker.ready.then((registration) => {
        registration.update()
      })
    }
  })
}

// Reload when a new service worker takes control of the page
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return
    refreshing = true
    window.location.reload()
  })
}

// Capture PWA install prompt globally so it isn't missed before visiting Profile
window.addEventListener('beforeinstallprompt', (e: any) => {
  e.preventDefault()
  ;(window as any).__deferredInstallPrompt = e
})

window.addEventListener('appinstalled', () => {
  ;(window as any).__deferredInstallPrompt = null
})
// Long-press on links/images opens the browser's link menu (copy link, reading list); keep the app feeling native.
document.addEventListener('contextmenu', (e) => {
  if ((e.target as Element | null)?.closest?.('a, img')) e.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <AccentProvider>
        <SWRConfig value={{ revalidateOnFocus: false, provider: () => swrCache }}>
          <AuthProvider>
            <App />
            <Toaster position="top-center" />
          </AuthProvider>
        </SWRConfig>
      </AccentProvider>
    </ThemeProvider>
  </StrictMode>,
)