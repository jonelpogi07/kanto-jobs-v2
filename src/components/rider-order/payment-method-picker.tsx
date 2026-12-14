import { useEffect } from 'react'
import { Banknote, Smartphone } from 'lucide-react'
import { codBadgeText } from '@/lib/rider-order'
import { cn } from '@/lib/utils'
import type { CodStatusDTO, RiderPaymentMethod } from '@/types'

/** Online payment to the store, or COD once the client unlocked it and the total fits the cap. */
export function PaymentMethodPicker({
  cod,
  value,
  onChange,
}: {
  cod: CodStatusDTO | undefined
  value: RiderPaymentMethod
  onChange: (method: RiderPaymentMethod) => void
}) {
  const codBadge = cod ? codBadgeText(cod) : 'Checking COD…'
  const codDisabled = codBadge !== null
  // The total can grow past the cap after COD was picked; fall back to GCash.
  useEffect(() => {
    if (cod && codDisabled && value === 'COD') onChange('ONLINE_PAYMENT')
  }, [cod, codDisabled, value, onChange])

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold">Payment method</legend>
      <div className="grid gap-2">
        <button
          type="button"
          aria-pressed={value === 'ONLINE_PAYMENT'}
          onClick={() => onChange('ONLINE_PAYMENT')}
          className={cn(
            'flex items-start gap-3 rounded-xl border p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            value === 'ONLINE_PAYMENT' ? 'border-primary bg-primary/5' : 'border-border bg-card',
          )}
        >
          <Smartphone className="mt-0.5 size-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-bold">GCash to the store</span>
            <span className="text-xs text-muted-foreground">After the store confirms, pay them with a reference and proof.</span>
          </span>
        </button>

        <button
          type="button"
          aria-pressed={value === 'COD'}
          disabled={codDisabled}
          onClick={() => onChange('COD')}
          className={cn(
            'flex items-start gap-3 rounded-xl border p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60',
            value === 'COD' ? 'border-primary bg-primary/5' : 'border-border bg-card',
          )}
        >
          <Banknote className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden="true" />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-bold">Cash on delivery</span>
            <span className="text-xs text-muted-foreground">{codBadge ?? 'Pay the rider when your order arrives.'}</span>
          </span>
        </button>
      </div>
    </fieldset>
  )
}
