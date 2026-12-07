import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'

const THRESHOLD = 56
const MAX_PULL = 88

/** Finds the nearest vertically scrollable ancestor (the app shell's <main>). */
function scrollParent(el: HTMLElement): HTMLElement | null {
  let node: HTMLElement | null = el
  while (node) {
    const overflowY = getComputedStyle(node).overflowY
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
    node = node.parentElement
  }
  return (document.scrollingElement as HTMLElement | null) ?? null
}

/**
 * Touch pull-to-refresh for a page's top scroll area. Horizontal swipes win
 * (carousels), and modals/sheets are ignored.
 */
export function PullToRefresh({
  onRefresh,
  children,
  className,
}: {
  onRefresh: () => Promise<unknown>
  children: React.ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pullRef = useRef(0)
  const refreshingRef = useRef(false)
  const dragRef = useRef<{ y: number; x: number; horizontal: boolean } | null>(null)
  const onRefreshRef = useRef(onRefresh)
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  onRefreshRef.current = onRefresh

  function updatePull(value: number) {
    pullRef.current = value
    setPull(value)
  }

  function finish() {
    refreshingRef.current = false
    setRefreshing(false)
    updatePull(0)
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const onStart = (event: TouchEvent) => {
      if (refreshingRef.current || event.touches.length !== 1) return
      if ((event.target as Element | null)?.closest('[role="dialog"]')) return
      if ((scrollParent(el)?.scrollTop ?? 0) > 0) {
        dragRef.current = null
        return
      }
      dragRef.current = { y: event.touches[0].clientY, x: event.touches[0].clientX, horizontal: false }
    }

    const onMove = (event: TouchEvent) => {
      const drag = dragRef.current
      if (!drag || event.touches.length !== 1) return
      const dy = event.touches[0].clientY - drag.y
      const dx = event.touches[0].clientX - drag.x
      // Let horizontal carousels and category chips keep their gesture.
      if (!drag.horizontal && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        drag.horizontal = true
        updatePull(0)
        return
      }
      if (drag.horizontal) return
      if (dy <= 0) {
        updatePull(0)
        return
      }
      if (dy > 8 && event.cancelable) event.preventDefault()
      updatePull(Math.min(MAX_PULL, dy * 0.5))
    }

    const onEnd = () => {
      const wasDragging = dragRef.current
      dragRef.current = null
      if (!wasDragging) return
      if (refreshingRef.current || pullRef.current < THRESHOLD) {
        updatePull(0)
        return
      }
      refreshingRef.current = true
      setRefreshing(true)
      updatePull(THRESHOLD)
      void Promise.resolve(onRefreshRef.current()).catch(() => {}).finally(finish)
    }

    const onCancel = () => {
      dragRef.current = null
      if (!refreshingRef.current) updatePull(0)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd)
    el.addEventListener('touchcancel', onCancel)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onCancel)
    }
  }, [])

  return (
    <div ref={ref} className={className}>
      <div
        style={{ height: refreshing ? THRESHOLD : pull }}
        className="flex shrink-0 items-center justify-center overflow-hidden text-xs font-medium text-muted-foreground transition-[height] duration-150 ease-out"
        aria-hidden={!refreshing && pull === 0}
      >
        {pull > 0 || refreshing ? (
          <span className="flex items-center gap-1.5" role={refreshing ? 'status' : undefined} aria-live="polite">
            {refreshing ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}
            {refreshing ? 'Refreshing…' : pull >= THRESHOLD ? 'Release to refresh' : 'Pull to refresh'}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  )
}
