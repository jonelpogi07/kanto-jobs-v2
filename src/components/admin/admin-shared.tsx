import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12" role="status">
      <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
      <span className="text-xs font-medium text-muted-foreground">{label}…</span>
    </div>
  )
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="mx-4 mt-4 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <Inbox className="size-6" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-semibold">{title}</p>
        {body ? <p className="text-sm text-pretty text-muted-foreground">{body}</p> : null}
      </div>
    </div>
  )
}

/** Small KPI tile used across the overview grid. */
export function StatCard({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: string | number
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger'
}) {
  const toneClass = {
    default: 'bg-card border-border text-foreground',
    primary: 'bg-primary-soft border-[var(--accent-border)] text-foreground',
    success: 'bg-success-soft border-success/20 text-foreground',
    warning: 'bg-warning-soft border-warning-border text-foreground',
    danger: 'bg-destructive/10 border-destructive/20 text-foreground',
  }[tone]
  return (
    <div className={cn('flex flex-col gap-1 rounded-2xl border p-3 shadow-card', toneClass)}>
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-xl leading-none font-extrabold tracking-tight tabular-nums">{value}</span>
    </div>
  )
}

export function Pagination({
  page,
  totalPages,
  totalElements,
  onPageChange,
}: {
  page: number
  totalPages: number
  totalElements: number
  onPageChange: (page: number) => void
}) {
  if (totalElements === 0) return null
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border/70 px-4 py-3 text-xs text-muted-foreground">
      <span>
        {totalElements} result{totalElements === 1 ? '' : 's'}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-full"
          aria-label="Previous page"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="min-w-10 text-center font-semibold tabular-nums text-foreground">
          {page + 1} / {Math.max(1, totalPages)}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="size-9 rounded-full"
          aria-label="Next page"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

/** Debounce a rapidly-changing value (e.g. a search box) before it hits the network. */
export function useDebouncedValue<T>(value: T, delayMs = 350): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(id)
  }, [value, delayMs])
  return debounced
}

const PILL = 'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 whitespace-nowrap'

export function StatusPill({ label, tone, className }: { label: string; tone: 'gray' | 'green' | 'blue' | 'amber' | 'red'; className?: string }) {
  const toneClass = {
    gray: 'bg-secondary text-muted-foreground',
    green: 'bg-success-soft text-success-ink',
    blue: 'bg-info-soft text-info-ink',
    amber: 'bg-warning-soft text-warning-ink',
    red: 'bg-destructive/10 text-destructive',
  }[tone]
  return <span className={cn(PILL, toneClass, className)}>{label}</span>
}