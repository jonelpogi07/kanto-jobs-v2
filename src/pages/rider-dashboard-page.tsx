import { useState } from 'react'
import { Link } from 'react-router'
import { Loader2, MapPin, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/app-shell'
import { buttonVariants } from '@/components/ui/button'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { RiderApplyForm } from '@/components/rider/rider-apply-form'
import { RiderActiveOrder } from '@/components/rider/rider-active-order'
import { RiderJobCard } from '@/components/rider/rider-job-card'
import { useActiveRiderJobs, useAvailableRiderJobs, useMyPartnerRider } from '@/hooks/use-api'
import { useRiderLocation } from '@/hooks/use-rider-location'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import type { PartnerRiderStatus, RiderJobDTO } from '@/types'

const STATUS_COPY: Record<PartnerRiderStatus, string> = {
  PENDING_ADMIN: 'Waiting for admin approval. Almost there.',
  APPROVED: 'Approved Partner Rider.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your rider account is suspended.',
}

export function RiderDashboardPage() {
  useDocumentTitle('Partner Rider')
  const { data: rider, isLoading, error, mutate } = useMyPartnerRider()
  const approved = rider?.status === 'APPROVED'
  const { lat, lng, error: locationError } = useRiderLocation(approved && Boolean(rider?.isAvailable))
  const { data: jobs, mutate: mutateJobs } = useAvailableRiderJobs(
    approved && rider?.isAvailable ? lat : null,
    approved && rider?.isAvailable ? lng : null,
  )
  const { data: active, mutate: mutateActive } = useActiveRiderJobs(approved)
  const [toggling, setToggling] = useState(false)

  async function setAvailable(available: boolean) {
    setToggling(true)
    try {
      await api.partnerRiders.setAvailable(available)
      await mutate()
      await mutateJobs()
    } catch (cause) {
      toast.error('Could not update your availability', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    } finally {
      setToggling(false)
    }
  }

  async function accept(job: RiderJobDTO) {
    try {
      if (job.kind === 'DELIVERY') await api.merchantOrders.accept(job.id)
      else await api.pabiliOrders.accept(job.id)
      toast.success('You took the order')
      await mutateJobs()
      await mutateActive()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Please try again.'
      toast.error(message.includes('Another rider took this') ? 'Another rider took this' : 'Could not accept the order', { description: message })
      await mutateJobs()
    }
  }

  const header = <PageHeader title="Partner Rider" />

  if (isLoading && !error) {
    return <>{header}<div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div></>
  }

  if (!rider) {
    return (
      <>
        {header}
        <main className="flex flex-col gap-4 px-4 py-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-5 text-center">
            <Truck className="size-9 text-[var(--accent-ink)]" aria-hidden="true" />
            <p className="font-bold">Earn from Delivery and Pabili orders</p>
            <p className="text-sm text-muted-foreground">Apply with your ID, vehicle and GCash. Admin approves you, then orders near you appear here.</p>
          </div>
          <RiderApplyForm onSaved={async () => { await mutate() }} />
        </main>
      </>
    )
  }

  if (rider.status !== 'APPROVED') {
    return (
      <>
        {header}
        <main className="flex flex-col gap-4 px-4 py-4">
          <section className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-bold">{STATUS_COPY[rider.status]}</p>
            {rider.adminNote ? <p className="text-sm text-muted-foreground">{rider.adminNote}</p> : null}
          </section>
          {rider.status === 'REJECTED' || rider.status === 'SUSPENDED' ? (
            <RiderApplyForm rider={rider} onSaved={async () => { await mutate() }} />
          ) : null}
        </main>
      </>
    )
  }

  const activeJobs = active ?? []
  const availableJobs = jobs ?? []

  return (
    <>
      {header}
      <main className="flex flex-col gap-4 px-4 py-4 pb-10">
        <section className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <Truck className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Available for orders</p>
            <p className="text-xs text-muted-foreground">
              {rider.isAvailable ? 'Orders near you show up below.' : 'Turn this on to see orders.'}
            </p>
          </div>
          <ToggleSwitch checked={rider.isAvailable} onChange={(next) => void setAvailable(next)} aria-label="Available for orders" disabled={toggling} />
        </section>

        {rider.isAvailable && locationError ? (
          <p role="status" className="rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-sm font-medium text-warning-ink">
            {locationError}
          </p>
        ) : null}

        {activeJobs.length > 0 ? (
          <section className="flex flex-col gap-3" aria-label="Your active orders">
            <h2 className="text-sm font-bold">Your active orders</h2>
            {activeJobs.map((job) => (
              <RiderActiveOrder key={`${job.kind}-${job.id}`} job={job} onChanged={async () => { await mutateActive(); await mutateJobs() }} />
            ))}
          </section>
        ) : null}

        {rider.isAvailable ? (
          <section className="flex flex-col gap-3" aria-label="Available orders">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <MapPin className="size-4 text-[var(--accent-ink)]" aria-hidden="true" />
              Available orders
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">{availableJobs.length}</span>
            </h2>
            {availableJobs.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                No orders near you right now. New ones appear here automatically.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {availableJobs.map((job) => (
                  <RiderJobCard key={`${job.kind}-${job.id}`} job={job} onAccept={accept} />
                ))}
              </ul>
            )}
          </section>
        ) : (
          <Link to="/explore?tab=tricycle" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full font-bold')}>
            Browse Tricycle rides instead
          </Link>
        )}
      </main>
    </>
  )
}
