import { Check } from 'lucide-react'
import { stepIndex, type OrderStep } from '@/lib/rider-order'
import { cn } from '@/lib/utils'

/**
 * One shared tracker for Delivery orders. Seven labeled columns do not fit a phone screen,
 * so the current step gets the words and the whole path becomes a bar.
 */
export function OrderStepTracker({ steps, status }: { steps: readonly OrderStep[]; status: string }) {
  const current = stepIndex(steps, status)
  if (current < 0) return null

  const total = steps.length
  const finished = current === total - 1
  const activeStep = steps[current]
  const nextStep = steps[current + 1]

  return (
    <div
      className="space-y-2"
      role="progressbar"
      aria-label="Order progress"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-valuetext={`Step ${current + 1} of ${total}: ${activeStep.label}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm font-bold leading-snug">
          {finished ? <Check className="size-4 shrink-0 text-primary" aria-hidden="true" /> : null}
          {activeStep.label}
        </p>
        <p className="shrink-0 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Step {current + 1} of {total}
        </p>
      </div>

      <ol className="flex items-center gap-1">
        {steps.map((step, index) => (
          <li
            key={step.status}
            className={cn('h-1.5 flex-1 rounded-full', index <= current ? 'bg-primary' : 'bg-border')}
          />
        ))}
      </ol>

      <p className="text-xs text-muted-foreground">
        {nextStep ? `Next: ${nextStep.label}` : 'The order is complete.'}
      </p>
    </div>
  )
}
