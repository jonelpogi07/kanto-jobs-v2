import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface LightboxItem {
  src: string
  name?: string
  isImage?: boolean
}

function isImageItem(item: LightboxItem): boolean {
  if (typeof item.isImage === 'boolean') return item.isImage
  return item.src.startsWith('data:image/') || !item.name || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(item.name)
}

const MAX_ZOOM = 5
const clampTo = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/**
 * Image that zooms (pinch, double-tap, wheel, +/- buttons) and pans when zoomed; at 1x a horizontal swipe
 * calls onSwipe. shortcut: zooms toward the centre rather than the pinch point, pan to reach the rest.
 */
function ZoomableImage({ src, alt, onSwipe }: { src: string; alt: string; onSwipe: (dir: -1 | 1) => void }) {
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 })
  const boxRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef({ dist: 0, scale: 1 })
  const tap = useRef({ time: 0, x: 0, y: 0, startX: 0, startY: 0, moved: false })

  const fit = useCallback((next: { scale: number; x: number; y: number }) => {
    const scale = clampTo(next.scale, 1, MAX_ZOOM)
    if (scale === 1 || !boxRef.current) return { scale: 1, x: 0, y: 0 }
    const maxX = (boxRef.current.clientWidth * (scale - 1)) / 2
    const maxY = (boxRef.current.clientHeight * (scale - 1)) / 2
    return { scale, x: clampTo(next.x, -maxX, maxX), y: clampTo(next.y, -maxY, maxY) }
  }, [])
  const zoomBy = (factor: number) => setView((v) => fit({ ...v, scale: v.scale * factor }))

  function onPointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) tap.current = { ...tap.current, startX: e.clientX, startY: e.clientY, moved: false }
    else tap.current.moved = true
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale: view.scale }
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (Math.hypot(e.clientX - tap.current.startX, e.clientY - tap.current.startY) > 8) tap.current.moved = true
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch.current.dist > 0) setView((v) => fit({ ...v, scale: pinch.current.scale * (dist / pinch.current.dist) }))
    } else if (pointers.current.size === 1 && view.scale > 1) {
      setView((v) => fit({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }))
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!pointers.current.delete(e.pointerId)) return
    if (pointers.current.size > 0) return
    const dx = e.clientX - tap.current.startX
    const dy = e.clientY - tap.current.startY
    if (view.scale === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onSwipe(dx < 0 ? 1 : -1)
      return
    }
    if (tap.current.moved) return
    const now = Date.now()
    if (now - tap.current.time < 300) {
      setView((v) => fit({ scale: v.scale > 1 ? 1 : 2.5, x: 0, y: 0 }))
      tap.current.time = 0
    } else {
      tap.current.time = now
    }
  }

  return (
    <div
      ref={boxRef}
      className="relative min-h-0 flex-1 touch-none overflow-hidden select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={(e) => zoomBy(Math.exp(-e.deltaY * 0.002))}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="size-full object-contain will-change-transform"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
      />
      <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/60 p-1" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" aria-label="Zoom out" disabled={view.scale <= 1} onClick={() => zoomBy(1 / 1.6)}
          className="rounded-full p-2 text-white hover:bg-white/15 disabled:opacity-30">
          <ZoomOut className="size-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Zoom in" disabled={view.scale >= MAX_ZOOM} onClick={() => zoomBy(1.6)}
          className="rounded-full p-2 text-white hover:bg-white/15 disabled:opacity-30">
          <ZoomIn className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function PhotoLightbox({
  items,
  index,
  onClose,
  onIndexChange,
  immersive = false,
}: {
  items: LightboxItem[]
  index: number | null
  onClose: () => void
  onIndexChange: (index: number) => void
  /** Full-screen viewer with pinch / double-tap / wheel zoom, for photos people want to inspect. Images only. */
  immersive?: boolean
}) {
  const count = items.length
  const open = index !== null && count > 0

  const goPrev = useCallback(() => {
    onIndexChange(Math.max(0, (index ?? 0) - 1))
  }, [index, onIndexChange])

  const goNext = useCallback(() => {
    onIndexChange(Math.min(count - 1, (index ?? 0) + 1))
  }, [count, index, onIndexChange])

  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const rootRef = useRef<HTMLDivElement>(null)

  // While open: hide everything else on the page from screen readers (inert), move focus in,
  // and on close give focus back to whatever opened it.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    // Only touch elements that weren't already inert, so we restore exactly what we changed.
    const hidden = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== rootRef.current && !el.inert,
    )
    hidden.forEach((el) => { el.inert = true })
    closeRef.current?.focus()
    return () => {
      hidden.forEach((el) => { el.inert = false })
      opener?.focus() // after un-inerting: focus can't land on an inert element
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Tab' && panelRef.current) {
        // Keep Tab inside the dialog so keyboard users don't wander into the page behind it.
        const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'))
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        } else if (!panelRef.current.contains(document.activeElement)) {
          e.preventDefault()
          first.focus()
        }
      } else if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation() // don't also close a sheet or dialog underneath
        onClose()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      }
    }
    // Capture phase: runs before other document keydown listeners (e.g. a bottom sheet's Escape).
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onClose, goPrev, goNext])

  if (!open || index === null) return null

  const current = items[index]
  const label = current.name?.trim() || `Photo ${index + 1}`

  if (immersive && isImageItem(current)) {
    return createPortal(
      <div ref={rootRef} className="fixed inset-0 z-[60]">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
          className="flex size-full flex-col bg-black text-white"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 p-3">
            <div className="min-w-0 flex-1 truncate text-sm font-medium">{label}</div>
            <div className="flex shrink-0 items-center gap-2 text-sm text-white/70">
              {count > 1 && <span className="whitespace-nowrap tabular-nums" aria-live="polite">{index + 1} / {count}</span>}
              <button ref={closeRef} type="button" onClick={onClose} aria-label="Close preview"
                className="rounded-full p-2 text-white hover:bg-white/15 transition-colors">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
          <ZoomableImage key={current.src} src={current.src} alt={label}
            onSwipe={(dir) => (dir < 0 ? goPrev() : goNext())} />
          {count > 1 && (
            <div className="flex shrink-0 items-center justify-between gap-2 p-3">
              <button type="button" onClick={goPrev} disabled={index <= 0} aria-label="Previous photo"
                className="rounded-full p-2.5 text-white hover:bg-white/15 disabled:opacity-30 transition-colors">
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
              <button type="button" onClick={goNext} disabled={index >= count - 1} aria-label="Next photo"
                className="rounded-full p-2.5 text-white hover:bg-white/15 disabled:opacity-30 transition-colors">
                <ChevronRight className="size-6" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div
      ref={rootRef}
      className="fixed inset-0 z-[60] flex items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Photo preview"
        className="relative z-10 flex flex-col w-full max-w-md w-[92vw] max-h-[680px] h-[76dvh] items-center rounded-2xl border border-background bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 w-full flex items-center justify-between gap-2 p-3 border-b border-border">
          <div className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{label}</div>
          <div className="shrink-0 flex items-center gap-2 text-sm text-muted-foreground">
            {count > 1 && (
              <span className="whitespace-nowrap" aria-live="polite">
                {index + 1} / {count}
              </span>
            )}
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full p-1.5 text-foreground/60 hover:text-foreground hover:bg-secondary transition-colors"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 w-full flex items-center justify-center p-3 overflow-hidden">
          {isImageItem(current) ? (
            <img
              src={current.src}
              alt={label}
              className="max-h-full max-w-full object-contain rounded-xl border border-border"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-xs text-muted-foreground">
              <div className="size-24 shrink-0 rounded-xl border border-border flex items-center justify-center bg-secondary/50">PDF</div>
              <p className="min-w-0 truncate max-w-[400px]" title={label}>
                {label}
              </p>
              <a
                href={current.src}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm underline underline-offset-4 text-foreground hover:underline"
              >
                Open file
              </a>
            </div>
          )}
        </div>

        {count > 1 && (
          <div className="shrink-0 w-full flex items-center justify-between gap-2 p-3 border-t border-border">
            <Button
              variant="ghost"
              size="icon"
              onClick={goPrev}
              aria-label="Previous photo"
              disabled={index <= 0}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </Button>
            <span className="flex-1 text-center text-sm text-muted-foreground" aria-hidden="true">
              {index + 1} / {count}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={goNext}
              aria-label="Next photo"
              disabled={index >= count - 1}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
/** Button that opens a single document/image URL in the lightbox (non-images get its open-link fallback). */
export function DocumentButton({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const [index, setIndex] = useState<number | null>(null)
  const name = href.split('?')[0].split('/').pop() || undefined
  return (
    <>
      <button type="button" className={className} onClick={() => setIndex(0)}>
        {children}
      </button>
      <PhotoLightbox items={[{ src: href, name }]} index={index} onClose={() => setIndex(null)} onIndexChange={setIndex} />
    </>
  )
}
