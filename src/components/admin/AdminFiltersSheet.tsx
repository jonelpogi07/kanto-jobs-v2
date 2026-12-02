import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function AdminFiltersSheet({
  activeCount,
  onOpen,
  onReset,
  onApply,
  children,
  labeledTrigger = false,
  applyLabel = 'Apply',
}: {
  activeCount: number
  onOpen: () => void
  onReset: () => void
  onApply: () => void
  children: ReactNode
  labeledTrigger?: boolean
  applyLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  function showFilters() {
    onOpen()
    setOpen(true)
  }

  function applyFilters() {
    onApply()
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        onClick={showFilters}
        aria-label={`Filters${activeCount > 0 ? ` (${activeCount} active)` : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          'relative flex h-11 shrink-0 items-center justify-center rounded-2xl border bg-card text-foreground outline-none transition-colors hover:bg-primary/5 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30',
          activeCount > 0 ? 'border-[var(--accent-ink)] text-[var(--accent-ink)]' : 'border-border',
          labeledTrigger ? 'w-full justify-start gap-2 px-3' : 'w-11',
        )}
      >
        <SlidersHorizontal className="size-5 shrink-0" aria-hidden="true" />
        {labeledTrigger ? <span className="text-sm font-semibold">Filters</span> : null}
        {activeCount > 0 ? (
          labeledTrigger ? (
            <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
              {activeCount} active
            </span>
          ) : (
            <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {activeCount}
            </span>
          )
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto h-[85dvh] max-h-[85dvh] w-full max-w-md gap-0 overflow-hidden rounded-t-3xl p-0"
        >
          <SheetHeader className="border-b border-border/80">
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Choose filters, then apply to update results.</SheetDescription>
          </SheetHeader>
          <div ref={scrollContainerRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {children}
          </div>
          <SheetFooter className="mt-0 border-t border-border/80 bg-card px-4 py-3">
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" className="h-11" onClick={onReset}>
                Reset
              </Button>
              <Button type="button" className="h-11" onClick={applyFilters}>
                {applyLabel}
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}
