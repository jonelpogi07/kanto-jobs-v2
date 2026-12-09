import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface BottomSheetModalProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  title?: string
  className?: string
}

// Open sheets, oldest first: Escape closes only the one on top.
const openSheets: object[] = []

export function BottomSheetModal({ isOpen, onClose, children, title, className }: BottomSheetModalProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    if (!isOpen) return
    const sheet = {}
    openSheets.push(sheet)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || openSheets[openSheets.length - 1] !== sheet) return
      event.stopPropagation()
      onCloseRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      openSheets.splice(openSheets.indexOf(sheet), 1)
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={title ? 'bottom-sheet-title' : undefined}>
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col max-h-[85dvh] overflow-hidden mx-auto w-full max-w-md">
        <div
          className={cn(
            'relative rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl flex flex-col min-h-0 max-h-full overflow-hidden',
            className
          )}
        >
          <div className="grid h-14 shrink-0 grid-cols-[40px_minmax(0,1fr)_40px] items-center gap-2 border-b border-border px-3">
            <span className="size-10" aria-hidden="true" />
            {title && (
              <h2 id="bottom-sheet-title" className="col-start-2 truncate text-center text-lg font-bold text-foreground">
                {title}
              </h2>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="col-start-3 size-10 min-h-[40px] min-w-[40px] shrink-0 rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted/80"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}