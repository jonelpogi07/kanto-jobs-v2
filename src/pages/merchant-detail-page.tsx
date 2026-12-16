import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowLeft, Loader2, Store } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/app-shell'
import { ProductPicker, type ProductSelection } from '@/components/merchant/product-picker'
import { GenerateGigModal } from '@/components/merchant/generate-gig-modal'
import { RatingInline } from '@/components/rating'
import { useMerchant } from '@/hooks/use-api'
import { MERCHANT_CATEGORY_LABELS } from '@/lib/format'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useGoBack } from '@/hooks/use-go-back'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { ReportListingButton } from '@/components/listing-report-button'

export function MerchantDetailPage() {
  const { id } = useParams()
  const merchantId = Number(id)
  const navigate = useNavigate()
  const { data: merchant, error, isLoading } = useMerchant(merchantId)
  const [selection, setSelection] = useState<Record<number, ProductSelection>>({})
  const [confirming, setConfirming] = useState(false)
  useDocumentTitle(merchant ? merchant.name : 'Storefront')

  const handleBack = useGoBack('/explore?tab=merchant')

  if (!Number.isFinite(merchantId)) {
    navigate('/explore?tab=merchant', { replace: true })
    return null
  }
  if (isLoading) {
    return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /><span className="sr-only">Loading store</span></div>
  }
  if (error || !merchant) {
    return (
      <>
        <PageHeader title="Store not found" action={<Link to="/explore?tab=merchant" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Explore</Link>} />
        <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {error?.message ?? 'This store may have been removed.'}
        </p>
      </>
    )
  }

  const selectedCount = Object.values(selection).reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = merchant.products.reduce((sum, product) => sum + Number(product.price) * (selection[product.id]?.quantity ?? 0), 0)
  const products = merchant.products.filter((item) => item.inStock)

  return (
    <>
      <PageHeader
        title={merchant.name}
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
        <section className="relative">
          {merchant.bannerImage ? (
            <img src={merchant.bannerImage} alt="" className="h-52 w-full object-cover" />
          ) : (
            <div className="flex h-52 items-center justify-center bg-secondary text-muted-foreground"><Store className="size-12" aria-hidden="true" /></div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 pt-12 text-white">
            <div className="flex flex-wrap gap-1.5">
              {merchant.categories.map((cat) => (
                <span key={cat} className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase">{MERCHANT_CATEGORY_LABELS[cat]}</span>
              ))}
            </div>
            <h1 className="mt-2 text-2xl font-extrabold">{merchant.name}</h1>
            {merchant.tagline ? <p className="text-sm">{merchant.tagline}</p> : null}
          </div>
        </section>
        <div className="space-y-4 px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <RatingInline average={merchant.ratingAverage} count={merchant.ratingCount} />
            <span>{merchant.barangay}, {merchant.city}</span>
            <span>{merchant.prepTimeMin}–{merchant.prepTimeMax} min prep</span>
            <span>{merchant.open24Hours ? 'Open 24 hours' : `${merchant.openTime}–${merchant.closeTime}`}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm">
            <span>Runner fee</span>
            <strong>Set by you when posting</strong>
          </div>
          {merchant.lat == null || merchant.lng == null ? (
            <p className="rounded-xl bg-warning-soft p-3 text-center text-sm font-semibold text-warning-ink">
              Store location not set — ordering is unavailable until the owner adds a store pin.
            </p>
          ) : !merchant.acceptingOrders ? (
            <p className="rounded-xl bg-muted p-3 text-center text-sm font-semibold text-muted-foreground">
              {merchant.open24Hours ? 'This store is paused by the owner right now.' : `This store is closed. It opens at ${merchant.openTime}.`}
            </p>
          ) : (
            <>
              <h2 className="text-lg font-extrabold">Menu & products</h2>
              {products.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No products are in stock right now.</p>
              ) : (
                <ProductPicker
                  products={merchant.products}
                  selection={selection}
                  onChange={(productId, value) => setSelection((current) => {
                    const next = { ...current }
                    if (value) next[productId] = value
                    else delete next[productId]
                    return next
                  })}
                />
              )}
            </>
          )}
          <ReportListingButton kind="MERCHANT" targetId={merchant.id} title={merchant.name} />
        </div>
      </main>
      {merchant.acceptingOrders && merchant.lat != null && selectedCount > 0 ? (
        // Anchored like the bottom nav (fixed on phones, absolute in the desktop frame), flush on top of its h-16 + border.
        <div className="fixed inset-x-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-md border-t border-border bg-background px-4 pt-3 pb-3 sm:absolute animate-in slide-in-from-bottom fade-in duration-300 ease-out motion-reduce:animate-none">
          <Button className="h-12 w-full text-base font-bold" onClick={() => setConfirming(true)}>
            Generate Gig · {selectedCount} {selectedCount === 1 ? 'item' : 'items'} (₱{subtotal.toLocaleString('en-PH')})
          </Button>
          <p className="mt-1.5 text-center text-xs text-muted-foreground">Runner fee is set on the next step.</p>
        </div>
      ) : null}
      <GenerateGigModal open={confirming} onClose={() => setConfirming(false)} merchant={merchant} selection={selection} />
    </>
  )
}
