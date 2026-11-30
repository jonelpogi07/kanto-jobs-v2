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
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="absolute bottom-0 left-0 right-0 mx-auto w-full max-w-md animate-slide-up">
        <div
          className={cn(
            'relative rounded-t-3xl border border-border bg-background shadow-2xl max-h-[90vh] flex flex-col overflow-hidden',
            className
          )}
        >
          <div className="flex items-center justify-center gap-2 px-4 py-3 border-b border-border">
            <div className="h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            {title && (
              <h2 id="bottom-sheet-title" className="text-lg font-bold text-foreground">
                {title}
              </h2>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="ml-auto text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}