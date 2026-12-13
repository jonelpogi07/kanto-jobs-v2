import { Check } from 'lucide-react'
import { stepIndex, type OrderStep } from '@/lib/rider-order'
import { cn } from '@/lib/utils'

/** One shared tracker for Delivery orders: dots and labels, exits show no step. */
export function OrderStepTracker({ steps, status }: { steps: readonly OrderStep[]; status: string }) {
  const current = stepIndex(steps, status)

  return (
    <ol className="flex items-start justify-between gap-1" aria-label="Order progress">
      {steps.map((step, index) => {
        // The last step is a destination: once reached the order is finished, so it gets a check like the rest.
        const finished = current === steps.length - 1
        const done = current >= 0 && (index < current || (finished && index === current))
        const active = index === current
        return (
          <li key={step.status} className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
            <span
              aria-hidden="true"
              className={cn(
                'flex size-6 items-center justify-center rounded-full border-2 text-[10px] font-bold',
                done && 'border-primary bg-primary text-primary-foreground',
                active && !done && 'border-primary bg-card text-primary',
                !done && !active && 'border-border bg-card text-muted-foreground',
              )}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span
              className={cn(
                'text-[10px] leading-tight',
                active ? 'font-bold text-foreground' : 'text-muted-foreground',
              )}
            >
              {step.label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
