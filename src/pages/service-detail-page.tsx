import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Loader2, Wrench } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/app-shell'
import { PackagePicker } from '@/components/service/package-picker'
import { BookServiceModal } from '@/components/service/book-service-modal'
import { RatingInline } from '@/components/rating'
import { VerifiedBadge } from '@/components/badges'
import { useServiceProvider } from '@/hooks/use-api'
import { SERVICE_CATEGORY_LABELS } from '@/lib/format'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useGoBack } from '@/hooks/use-go-back'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { ReportListingButton } from '@/components/listing-report-button'

export function ServiceDetailPage() {
  const { id } = useParams()
  const providerId = Number(id)
  const navigate = useNavigate()
  const { data: provider, error, isLoading } = useServiceProvider(providerId)
  const [selected, setSelected] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  useDocumentTitle(provider ? provider.name : 'Service Provider')
  const handleBack = useGoBack('/explore?tab=services')

  if (!Number.isFinite(providerId)) {
    navigate('/explore?tab=services', { replace: true })
    return null
  }
  if (isLoading) {
    return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /><span className="sr-only">Loading service provider</span></div>
  }
  if (error || !provider) {
    return (
      <>
        <PageHeader title="Provider not found" action={<Link to="/explore?tab=services" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Explore</Link>} />
        <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {error?.message ?? 'This service provider may have been removed.'}
        </p>
      </>
    )
  }

  const packages = provider.packages.filter((item) => item.isActive)

  return (
    <>
      <PageHeader
        title={provider.name}
        action={
          <>
            <GigCoinBadge />
            <Button variant="ghost" size="icon-sm" aria-label="Back" onClick={handleBack} className="ml-2">
              <ArrowLeft aria-hidden="true" />
            </Button>
          </>
        }
      />
      <main className="flex-1 pb-28">
        <section className="flex items-center gap-4 border-b border-border p-4">
          <div className="size-24 shrink-0 overflow-hidden rounded-2xl bg-secondary">
            {provider.thumbnailImage ? (
              <img src={provider.thumbnailImage} alt="" className="size-full object-cover" />
            ) : (
              <div className="flex size-full items-center justify-center text-muted-foreground"><Wrench className="size-10" aria-hidden="true" /></div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--accent-ink)]">{SERVICE_CATEGORY_LABELS[provider.category]}</span>
              {provider.isVerified ? <VerifiedBadge compact /> : null}
            </div>
            <h1 className="mt-1 text-xl font-extrabold">{provider.name}</h1>
            <RatingInline average={provider.ratingAverage} count={provider.ratingCount} />
            {provider.responseTimeEstimate ? <p className="mt-1 text-xs text-muted-foreground">Usually responds {provider.responseTimeEstimate}</p> : null}
          </div>
        </section>
        <div className="space-y-4 px-4 py-4">
          {provider.bio ? <p className="text-sm leading-relaxed text-muted-foreground">{provider.bio}</p> : null}
          <p className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{provider.barangay}, {provider.city}</span><span>Starting at ₱{provider.startingRate}</span>
          </p>
          {!provider.isAvailable ? (
            <p className="rounded-xl bg-muted p-3 text-center text-sm font-semibold text-muted-foreground">This provider is currently unavailable.</p>
          ) : (
            <>
              <h2 className="text-lg font-extrabold">Service packages</h2>
              {packages.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No active packages are available right now.</p>
              ) : (
                <PackagePicker packages={packages} selected={selected} onToggle={(packageId) => setSelected((current) =>
                  current.includes(packageId) ? current.filter((id) => id !== packageId) : [...current, packageId],
                )} />
              )}
            </>
          )}
          <ReportListingButton kind="SERVICE" targetId={provider.id} title={provider.name} />
        </div>
      </main>
      {provider.isAvailable ? (
        <div className="sticky bottom-0 border-t border-border bg-background/95 p-4 backdrop-blur">
          <Button className="h-12 w-full font-bold" disabled={selected.length === 0} onClick={() => setConfirming(true)}>
            Book Service{selected.length ? ` · ${selected.length} package${selected.length === 1 ? '' : 's'}` : ''}
          </Button>
          {selected.length === 0 ? <p className="mt-1 text-center text-xs text-muted-foreground">Choose at least one package to continue.</p> : null}
        </div>
      ) : null}
      <BookServiceModal open={confirming} onClose={() => setConfirming(false)} provider={provider} packageIds={selected} />
    </>
  )
}
