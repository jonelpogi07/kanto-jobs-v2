import { cn } from '@/lib/utils'
import { PILL_LABELS, PILL_ORDER, type ExplorePill, type PillTab } from '@/lib/explore-pills'

/** All / mine / incoming switch. */
export function ExplorePillToggle({ tab, value, onChange, badge, hideIncoming = false }: {
  tab: PillTab
  /** Partner-only pill (Store orders, Requests, Guests) for someone who isn't that partner. */
  hideIncoming?: boolean
  value: ExplorePill
  onChange: (pill: ExplorePill) => void
  badge?: Partial<Record<ExplorePill, number>>
}) {
  return (
    <div role="tablist" aria-label="Show" className={cn('grid gap-0.5 rounded-full border border-border bg-secondary p-0.5', hideIncoming ? 'grid-cols-2' : 'grid-cols-3')}>
      {PILL_ORDER.filter((p) => !(hideIncoming && p === 'incoming')).map((p) => {
        const count = badge?.[p] ?? 0
        return (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={value === p}
            onClick={() => onChange(p)}
            className={cn(
              'relative h-9 min-w-0 truncate rounded-full px-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              value === p ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {PILL_LABELS[tab][p]}
            {count > 0 ? (
              <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-white">
                {count > 9 ? '9+' : count}
                <span className="sr-only"> waiting</span>
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
