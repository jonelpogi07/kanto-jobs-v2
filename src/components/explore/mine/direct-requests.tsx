import { isServiceBookingOfMe } from '@/lib/explore-pills'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CheckCircle2, Loader2, MessageCircle, X } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ApplicationStatusBadge } from '@/components/badges'
import { useMyApplications, useRefreshAll } from '@/hooks/use-api'
import { canChat } from '@/lib/application-access'
import { formatPay } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { ApplicationDTO } from '@/types'
import { Loading, Empty } from '@/components/explore/mine/shared'

export function DirectRequests({ providerId }: { providerId: number }) {
  const { data, isLoading, error } = useMyApplications()
  const refreshAll = useRefreshAll()
  const [responding, setResponding] = useState<{ id: number; accept: boolean } | null>(null)
  const requests = (data?.content ?? []).filter((application) => isServiceBookingOfMe(application, providerId))

  async function respond(application: ApplicationDTO, accept: boolean) {
    setResponding({ id: application.id, accept })
    try {
      await api.applications.respondToInvitation(application.id, accept)
      toast.success(accept ? 'Service request accepted' : 'Service request declined')
      await refreshAll()
    } catch (error) {
      toast.error(accept ? 'Could not accept request' : 'Could not decline request', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setResponding(null)
    }
  }

  if (isLoading) return <Loading />
  if (error) {
    return <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{error.message}</p>
  }
  if (requests.length === 0) {
    return <Empty title="No direct requests yet" body="Clients who book your service packages will appear here." cta="Explore services" to="/explore" />
  }

  return (
    <ul className="flex flex-col gap-3 px-4 pt-4 pb-6">
      {requests.map((application) => {
        const job = application.job
        if (!job) return null
        return (
          <li key={application.id}>
            <article className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/jobs/${job.id}`} className="font-bold hover:text-[var(--accent-ink)]">{job.title}</Link>
                  <p className="mt-1 text-xs text-muted-foreground">{job.barangay}, {job.city}</p>
                </div>
                <ApplicationStatusBadge status={application.status} />
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">Service rate</span>
                <strong>{formatPay(job.serviceFee ?? job.amount, job.compensationType)}</strong>
              </div>
              {job.orderItems?.length ? (
                <ul className="rounded-xl bg-secondary p-3 text-xs">
                  {job.orderItems.map((item) => <li key={item.productId}>{item.productName} · ₱{item.unitPrice.toFixed(2)}</li>)}
                </ul>
              ) : null}
              {application.status === 'INVITED' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="destructive" onClick={() => void respond(application, false)} disabled={responding?.id === application.id}>
                    {responding?.id === application.id && !responding.accept ? <Loader2 className="animate-spin" aria-hidden="true" /> : <X aria-hidden="true" />}
                    Decline
                  </Button>
                  <Button onClick={() => void respond(application, true)} disabled={responding?.id === application.id}>
                    {responding?.id === application.id && responding.accept ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                    Accept
                  </Button>
                </div>
              ) : null}
              {canChat(application.status) ? (
                <Link to={`/messages/${application.id}`} className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}>
                  <MessageCircle aria-hidden="true" /> Message client
                </Link>
              ) : null}
            </article>
          </li>
        )
      })}
    </ul>
  )
}
