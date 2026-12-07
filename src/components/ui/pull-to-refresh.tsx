import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

const THRESHOLD = 56
const MAX_PULL = 88
/** Resting gap between the sticky header's bottom edge and the pill. */
const REST_GAP = 8
/** How far the pill tucks back up behind the header edge while idle. */
const HIDE_TRAVEL = 20

interface Anchor {
  top: number
  left: number
}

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

/** The sticky header this page pins to the top, if it has one. */
function stickyHeader(scope: HTMLElement): HTMLElement | null {
  for (const header of scope.querySelectorAll<HTMLElement>('header')) {
    if (getComputedStyle(header).position === 'sticky') return header
  }
  return null
}

/**
 * Touch pull-to-refresh for a page's top scroll area. Only the floating pill
 * moves, so the page never shifts. It is anchored to the sticky header's real
 * bottom edge (measured when the gesture starts), centred on the header, so it
 * never collides with header content. Horizontal swipes win (carousels), and
 * modals/sheets are ignored.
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
  const dragRef = useRef<{ y: number; x: number; horizontal: boolean; scroller: HTMLElement | null } | null>(null)
  const onRefreshRef = useRef(onRefresh)
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [anchor, setAnchor] = useState<Anchor | null>(null)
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

  /** Places the pill just under the sticky header, centred on it. */
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    const header = stickyHeader(el)
    const rect = (header ?? el).getBoundingClientRect()
    setAnchor({ top: rect.bottom + REST_GAP, left: rect.left + rect.width / 2 })
  }, [])

  useEffect(() => {
    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [measure])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const onStart = (event: TouchEvent) => {
      if (refreshingRef.current || event.touches.length !== 1) return
      if ((event.target as Element | null)?.closest('[role="dialog"]')) return
      const scroller = scrollParent(el)
      if ((scroller?.scrollTop ?? 0) > 0) {
        dragRef.current = null
        return
      }
      // The header is pinned while we pull, so one measurement holds for the gesture.
      measure()
      dragRef.current = {
        y: event.touches[0].clientY,
        x: event.touches[0].clientX,
        horizontal: false,
        scroller,
      }
    }

    const onMove = (event: TouchEvent) => {
      const drag = dragRef.current
      if (!drag || event.touches.length !== 1) return
      // Scrolled away from the top mid-gesture: hand the gesture back to the browser.
      if ((drag.scroller?.scrollTop ?? 0) > 0) {
        dragRef.current = null
        updatePull(0)
        return
      }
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
      measure()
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
  }, [measure])

  const dragging = pull > 0 && !refreshing
  const visible = dragging || refreshing
  const progress = Math.min(1, pull / THRESHOLD)
  // Eases up from behind the header edge as the pull grows, and settles at rest
  // while refreshing; releasing short of the threshold fades it back out.
  const offset = visible ? Math.round(-HIDE_TRAVEL * (1 - progress)) : -HIDE_TRAVEL
  const scale = 0.75 + 0.25 * progress

  return (
    <div ref={ref} className={className}>
      {anchor ? (
        <div
          role={refreshing ? 'status' : undefined}
          aria-live="polite"
          aria-hidden={!visible}
          className={cn(
            'pointer-events-none fixed z-40 flex size-10 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-float backdrop-blur-md',
            !dragging && 'transition-[transform,opacity] duration-200 ease-out',
          )}
          style={{
            top: anchor.top,
            left: anchor.left,
            opacity: visible ? progress : 0,
            transform: `translate(-50%, ${offset}px) scale(${scale.toFixed(3)})`,
          }}
        >
          <RefreshCw
            className={cn('size-4.5 text-[var(--accent-primary)]', refreshing && 'animate-spin')}
            style={refreshing ? undefined : { transform: `rotate(${Math.round(progress * 180)}deg)` }}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span className="sr-only">{refreshing ? 'Refreshing…' : 'Pull to refresh'}</span>
        </div>
      ) : null}
      {children}
    </div>
  )
}
