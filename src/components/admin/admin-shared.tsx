import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex justify-center py-12" role="status">
      <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="mx-4 mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      {body ? <p className="text-sm text-muted-foreground">{body}</p> : null}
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
    primary: 'bg-primary-soft border-primary/20 text-foreground',
    success: 'bg-success-soft border-success/20 text-foreground',
    warning: 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-900/20 dark:border-amber-800/40 dark:text-amber-200',
    danger: 'bg-destructive/10 border-destructive/20 text-foreground',
  }[tone]
  return (
    <div className={cn('flex flex-col gap-0.5 rounded-xl border p-3', toneClass)}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-xl font-extrabold leading-tight">{value}</span>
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
    <div className="flex items-center justify-between gap-2 px-4 py-3 text-xs text-muted-foreground">
      <span>
        {totalElements} result{totalElements === 1 ? '' : 's'}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="font-semibold text-foreground">
          {page + 1} / {Math.max(1, totalPages)}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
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
    green: 'bg-success-soft text-emerald-700 dark:text-emerald-300',
    blue: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300',
    red: 'bg-destructive/10 text-destructive',
  }[tone]
  return <span className={cn(PILL, toneClass, className)}>{label}</span>
}