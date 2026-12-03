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

export function BottomSheetModal({ isOpen, onClose, children, title, className }: BottomSheetModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby={title ? 'bottom-sheet-title' : undefined}>
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="fixed inset-x-0 bottom-0 z-50 flex flex-col max-h-[92dvh] overflow-hidden mx-auto w-full max-w-md">
        <div
          className={cn(
            'relative rounded-t-2xl border border-border bg-card text-card-foreground shadow-xl flex flex-col min-h-0 overflow-hidden',
            className
          )}
        >
          <div className="relative flex items-center justify-center gap-2 px-4 py-3 border-b border-border shrink-0">
            {title && (
              <h2 id="bottom-sheet-title" className="text-lg font-bold text-foreground">
                {title}
              </h2>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="absolute right-3 top-1/2 -translate-y-1/2 size-8 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X className="size-4" aria-hidden="true" />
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