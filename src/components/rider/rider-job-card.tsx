import { useState } from 'react'
import { Loader2, MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatPeso } from '@/lib/rider-order'
import type { RiderJobDTO } from '@/types'

/** One open order a rider can take. First to accept wins. */
export function RiderJobCard({ job, onAccept }: { job: RiderJobDTO; onAccept: (job: RiderJobDTO) => Promise<void> }) {
  const [busy, setBusy] = useState(false)

  async function accept() {
    setBusy(true)
    try {
      await onAccept(job)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold">
          Delivery · Order #{job.id}
        </span>
        {job.distanceToPickupKm > 0 ? <span className="text-[11px] text-muted-foreground">{job.distanceToPickupKm.toFixed(1)} km to pickup</span> : null}
      </div>
      <div className="flex items-start gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
        <div className="min-w-0">
          <p className="truncate font-semibold">{job.pickupLabel ?? 'Pickup'}</p>
          <p className="truncate text-xs text-muted-foreground">
            → {[job.dropoffBarangay, job.dropoffCity].filter(Boolean).join(', ') || job.dropoffLabel || 'Drop-off'} · {job.tripKm.toFixed(1)} km
          </p>
        </div>
      </div>
      {job.items?.length ? (
        <ul className="rounded-xl bg-secondary/60 px-3 py-2 text-xs">
          {job.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">{item.quantity}× {item.productName}</span>
              <span className="shrink-0 text-muted-foreground">{formatPeso(item.unitPrice * item.quantity)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-success-ink">{formatPeso(job.deliveryFee)} fee</p>
        <p className="text-xs text-muted-foreground">
          {job.paymentMethod === 'COD' ? `COD · ${formatPeso(job.orderTotal)}` : `Online · ${formatPeso(job.orderTotal)}`}
        </p>
      </div>
      <Button className="h-10 w-full font-bold" disabled={busy} onClick={() => void accept()}>
        {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
        Accept
      </Button>
    </li>
  )
}
