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
import { GigCoinBadge } from '@/components/GigCoinBadge'

export function MerchantDetailPage() {
  const { id } = useParams()
  const merchantId = Number(id)
  const navigate = useNavigate()
  const { data: merchant, error, isLoading } = useMerchant(merchantId)
  const [selection, setSelection] = useState<Record<number, ProductSelection>>({})
  const [confirming, setConfirming] = useState(false)
  useDocumentTitle(merchant ? merchant.name : 'Storefront')

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/explore')
    }
  }

  if (!Number.isFinite(merchantId)) {
    navigate('/explore', { replace: true })
    return null
  }
  if (isLoading) {
    return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /><span className="sr-only">Loading store</span></div>
  }
  if (error || !merchant) {
    return (
      <>
        <PageHeader title="Store not found" action={<Link to="/explore" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Explore</Link>} />
        <p role="alert" className="m-4 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
          {error?.message ?? 'This store may have been removed.'}
        </p>
      </>
    )
  }

  const selectedCount = Object.values(selection).reduce((sum, item) => sum + item.quantity, 0)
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
          </div>
          <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm">
            <span>Runner fee</span>
            <strong>Set by you when posting</strong>
          </div>
          {!merchant.isOpen ? (
            <p className="rounded-xl bg-muted p-3 text-center text-sm font-semibold text-muted-foreground">This store is currently closed.</p>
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
        </div>
      </main>
      {merchant.isOpen ? (
        <div className="sticky bottom-0 border-t border-border bg-background/95 p-4 backdrop-blur">
          <Button className="h-12 w-full font-bold" disabled={selectedCount === 0} onClick={() => setConfirming(true)}>
            Generate Gig{selectedCount ? ` · ${selectedCount} item${selectedCount === 1 ? '' : 's'}` : ''}
          </Button>
          {selectedCount === 0 ? <p className="mt-1 text-center text-xs text-muted-foreground">Choose at least one product to continue.</p> : null}
        </div>
      ) : null}
      <GenerateGigModal open={confirming} onClose={() => setConfirming(false)} merchant={merchant} selection={selection} />
    </>
  )
}
