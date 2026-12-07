import { Check } from 'lucide-react'
import type { ServicePackageDTO } from '@/types'
import { cn } from '@/lib/utils'

/** Structurally shared by provider packages and gigster services. */
type PickableService = Pick<ServicePackageDTO, 'id' | 'name' | 'rate' | 'description' | 'image' | 'estimatedDuration'>

export function PackagePicker({
  packages,
  selected,
  onToggle,
}: {
  packages: PickableService[]
  selected: number[]
  onToggle: (packageId: number) => void
}) {
  return (
    <ul className="flex flex-col gap-3">
      {packages.map((item) => {
        const active = selected.includes(item.id)
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(item.id)}
              className={cn(
                'flex w-full items-start gap-3 rounded-2xl border bg-card p-3 text-left transition-colors',
                active ? 'border-primary bg-primary/5' : 'border-border',
              )}
            >
              {item.image ? <img src={item.image} alt="" className="size-16 shrink-0 rounded-xl object-cover" /> : null}
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <span className="font-bold">{item.name}</span>
                  <span className="shrink-0 font-extrabold">₱{item.rate}</span>
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">{item.description}</span>
                {item.estimatedDuration ? (
                  <span className="mt-1 block text-[11px] text-muted-foreground">{item.estimatedDuration}</span>
                ) : null}
              </span>
              <span className={cn(
                'flex size-5 shrink-0 items-center justify-center rounded-full border',
                active && 'border-primary bg-primary text-primary-foreground',
              )}>
                {active ? <Check className="size-3" aria-hidden="true" /> : null}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
