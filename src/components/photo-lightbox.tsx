import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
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

export function PhotoLightbox({
  items,
  index,
  onClose,
  onIndexChange,
}: {
  items: LightboxItem[]
  index: number | null
  onClose: () => void
  onIndexChange: (index: number) => void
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
