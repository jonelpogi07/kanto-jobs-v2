import { Link } from 'react-router'
import { Loader2, Truck } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/app-shell'
import { RiderApplyForm } from '@/components/rider/rider-apply-form'
import { useMyPartnerRider } from '@/hooks/use-api'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { cn } from '@/lib/utils'
import type { PartnerRiderStatus } from '@/types'

const STATUS_COPY: Record<PartnerRiderStatus, string> = {
  PENDING_ADMIN: 'Waiting for admin approval. Almost there.',
  APPROVED: 'Approved Partner Rider.',
  REJECTED: 'Your application was rejected.',
  SUSPENDED: 'Your rider account is suspended.',
}

/** Profile → Partner Rider: apply, see approval status. Approved riders work from Explore → Orders. */
export function RiderDashboardPage() {
  const { data: rider, isLoading, error, mutate } = useMyPartnerRider()
  useDocumentTitle('Rider Dashboard')

  if (isLoading && !error) return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>

  return (
    <>
      <PageHeader title="Rider Dashboard" backTo="/profile" />
      <main className="flex-1 space-y-4 px-4 py-4">
        {!rider ? (
          <>
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border bg-card p-5 text-center">
              <Truck className="size-9 text-[var(--accent-ink)]" aria-hidden="true" />
              <p className="font-bold">Earn by delivering store orders</p>
              <p className="text-sm text-muted-foreground">Apply with your ID, vehicle and GCash. Once admin approves you, open orders appear in Explore → Orders.</p>
            </div>
            <RiderApplyForm onSaved={async () => { await mutate() }} />
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-bold">{STATUS_COPY[rider.status]}</p>
              {rider.adminNote ? <p className="text-sm text-muted-foreground">{rider.adminNote}</p> : null}
            </div>
            {rider.status === 'APPROVED' ? (
              <Link to="/explore?tab=orders" className={cn(buttonVariants(), 'h-11 w-full font-bold')}>
                <Truck aria-hidden="true" />
                Go to Orders
              </Link>
            ) : null}
            {rider.status === 'REJECTED' ? <RiderApplyForm rider={rider} onSaved={async () => { await mutate() }} /> : null}
          </>
        )}
      </main>
    </>
  )
}
