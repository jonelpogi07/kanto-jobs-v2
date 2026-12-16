import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowDown, ArrowUp, Camera, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { LocationPinPicker } from '@/components/location/location-pin-picker'
import { StepperInput } from '@/components/ui/stepper-input'
import { ToggleSwitch } from '@/components/ui/toggle-switch'
import { PageHeader } from '@/components/layout/app-shell'
import { useMyMerchant } from '@/hooks/use-api'
import { GigCoinBadge } from '@/components/GigCoinBadge'
import { MERCHANT_CATEGORIES, MERCHANT_CATEGORY_LABELS } from '@/lib/format'
import { LOCATIONS } from '@/lib/locations'
import { api } from '@/services/api'
import { uploadMerchantImage, uploadMerchantProductImage } from '@/lib/upload'
import type { MerchantCategory, MerchantProductDTO, MerchantProductRequest, Pin } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'
import { useSWRConfig } from 'swr'

export function MerchantDashboardPage() {
  const { data: merchant, isLoading, error } = useMyMerchant()
  const { mutate } = useSWRConfig()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = (searchParams.get('tab') as 'storefront' | 'products') ?? 'storefront'
  const setTab = (newTab: 'storefront' | 'products') => {
    setSearchParams({ tab: newTab }, { replace: true })
  }
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [bannerImage, setBannerImage] = useState('')
  const [categories, setCategories] = useState<MerchantCategory[]>(['FOOD'])
  const [locationKey, setLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [storePin, setStorePin] = useState<Pin | null>(null)
  const [isOpen, setIsOpen] = useState(true)
  const [prepTimeMin, setPrepTimeMin] = useState('15')
  const [prepTimeMax, setPrepTimeMax] = useState('20')
  const [openTime, setOpenTime] = useState('08:00')
  const [closeTime, setCloseTime] = useState('21:00')
  const [open24Hours, setOpen24Hours] = useState(false)
  const [gcashAccountName, setGcashAccountName] = useState('')
  const [gcashNumber, setGcashNumber] = useState('')
  const [gcashQrUrl, setGcashQrUrl] = useState('')
  const [gcashQrFile, setGcashQrFile] = useState<File | null>(null)
  const gcashQrInput = useRef<HTMLInputElement>(null)
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [bannerPreview, setBannerPreview] = useState('')
  const bannerInput = useRef<HTMLInputElement>(null)
  const [editingProductId, setEditingProductId] = useState<number | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [moveBusy, setMoveBusy] = useState<Record<number, boolean>>({})
  const [pendingStock, setPendingStock] = useState<Record<number, boolean>>({})
  const [stockRequestId, setStockRequestId] = useState<Record<number, number>>({})
  useDocumentTitle('Merchant Dashboard')

  useEffect(() => {
    if (!merchant) return
    setName(merchant.name)
    setTagline(merchant.tagline ?? '')
    setBannerImage(merchant.bannerImage ?? '')
    setCategories(merchant.categories.length > 0 ? merchant.categories : ['FOOD'])
    setLocationKey(`${merchant.barangay}|${merchant.city}`)
    setStorePin(merchant.lat != null && merchant.lng != null ? { lat: merchant.lat, lng: merchant.lng, label: null } : null)
    setIsOpen(merchant.isOpen)
    setPrepTimeMin(String(merchant.prepTimeMin))
    setPrepTimeMax(String(merchant.prepTimeMax))
    setOpenTime(merchant.openTime ?? '08:00')
    setCloseTime(merchant.closeTime ?? '21:00')
    setOpen24Hours(Boolean(merchant.open24Hours))
    setGcashAccountName(merchant.gcashAccountName ?? '')
    setGcashNumber(merchant.gcashNumber ?? '')
    setGcashQrUrl(merchant.gcashQrUrl ?? '')
  }, [merchant])

  useEffect(() => {
    if (!bannerFile) {
      setBannerPreview('')
      return
    }
    const url = URL.createObjectURL(bannerFile)
    setBannerPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [bannerFile])

  async function saveStorefront(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (categories.length === 0) {
      toast.error('Please select at least one category')
      return
    }
    const [barangay, city] = locationKey.split('|')
    setSaving(true)
    try {
      const image = bannerFile ? await uploadMerchantImage(bannerFile) : bannerImage || null
      const qr = gcashQrFile ? await uploadMerchantImage(gcashQrFile) : gcashQrUrl || null
      const request = {
        name: name.trim(),
        tagline: tagline.trim() || null,
        bannerImage: image,
        categories,
        barangay,
        city,
        isOpen,
        prepTimeMin: Number(prepTimeMin),
        prepTimeMax: Number(prepTimeMax),
        openTime,
        closeTime,
        open24Hours,
        gcashAccountName: gcashAccountName.trim() || null,
        gcashNumber: gcashNumber.trim() || null,
        gcashQrUrl: qr,
        lat: storePin?.lat ?? null,
        lng: storePin?.lng ?? null,
      }
      if (merchant) await api.merchants.update(merchant.id, request)
      else await api.merchants.create(request)
      setBannerImage(image ?? '')
      setBannerFile(null)
      setGcashQrUrl(qr ?? '')
      setGcashQrFile(null)
      if (bannerInput.current) bannerInput.current.value = ''
      if (gcashQrInput.current) gcashQrInput.current.value = ''
      await mutate('/merchants/me')
      toast.success(merchant ? 'Storefront updated' : 'Merchant profile created')
    } catch (saveError) {
      toast.error('Could not save storefront', {
        description: saveError instanceof Error ? saveError.message : 'Please review your details and try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function removeStorefront() {
    if (!merchant || !window.confirm('Delete your merchant profile and all products?')) return
    try {
      await api.merchants.remove(merchant.id)
      await mutate('/merchants/me')
      setTab('storefront')
      toast.success('Merchant profile deleted')
    } catch (deleteError) {
      toast.error('Could not delete storefront', {
        description: deleteError instanceof Error ? deleteError.message : 'Please try again.',
      })
    }
  }

  async function saveProduct(request: MerchantProductRequest) {
    if (!merchant) return
    if (editingProductId) await api.merchants.updateProduct(merchant.id, editingProductId, request)
    else await api.merchants.addProduct(merchant.id, request)
    await mutate('/merchants/me')
    toast.success(editingProductId ? 'Product updated' : 'Product added')
  }

  async function toggleStock(product: MerchantProductDTO) {
    if (!merchant) return
    const productId = product.id
    // Use the latest server-confirmed state as the base
    const currentConfirmedStock = product.inStock
    // The new desired state is the opposite of what the user sees (which may be optimistic)
    const effectiveCurrent = pendingStock[productId] ?? currentConfirmedStock
    const newStock = !effectiveCurrent

    // Increment request counter for this product (tracks in-flight requests)
    const nextRequestId = (stockRequestId[productId] ?? 0) + 1
    setStockRequestId(prev => ({ ...prev, [productId]: nextRequestId }))

    // Optimistic update: immediately update local state
    setPendingStock(prev => ({ ...prev, [productId]: newStock }))

    try {
      await api.merchants.setProductStock(merchant.id, productId, newStock)
      // Only reconcile if this is still the latest request for this product
      const latestId = stockRequestId[productId] ?? 0
      if (nextRequestId === latestId) {
        await mutate('/merchants/me')
      }
    } catch (stockError) {
      // Rollback only if this is still the latest request
      const latestId = stockRequestId[productId] ?? 0
      if (nextRequestId === latestId) {
        setPendingStock(prev => ({ ...prev, [productId]: currentConfirmedStock }))
        toast.error('Could not update stock', {
          description: stockError instanceof Error ? stockError.message : 'Please try again.',
        })
      }
    }
    // No finally block clearing state - request counter handles race conditions
  }

  async function deleteProduct(product: MerchantProductDTO) {
    if (!merchant || !window.confirm(`Delete "${product.name}"?`)) return
    try {
      await api.merchants.removeProduct(merchant.id, product.id)
      await mutate('/merchants/me')
      toast.success('Product deleted')
    } catch (deleteError) {
      toast.error('Could not delete product', {
        description: deleteError instanceof Error ? deleteError.message : 'Please try again.',
      })
    }
  }

  async function moveProduct(product: MerchantProductDTO, direction: -1 | 1) {
    if (!merchant) return
    const products = [...merchant.products].sort((a, b) => a.sortOrder - b.sortOrder)
    const index = products.findIndex((item) => item.id === product.id)
    const target = index + direction
    if (target < 0 || target >= products.length) return
    ;[products[index], products[target]] = [products[target], products[index]]
    setMoveBusy(prev => ({ ...prev, [product.id]: true }))
    try {
      await Promise.all([index, target].map((position) => {
        const item = products[position]
        return api.merchants.updateProduct(merchant.id, item.id, {
          name: item.name,
          description: item.description,
          image: item.image,
          price: item.price,
          inStock: item.inStock,
          sortOrder: position,
        })
      }))
      await mutate('/merchants/me')
    } catch (moveError) {
      toast.error('Could not reorder products', {
        description: moveError instanceof Error ? moveError.message : 'Please try again.',
      })
    } finally {
      setMoveBusy(prev => ({ ...prev, [product.id]: false }))
    }
  }

  if (isLoading) return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>

  return (
    <>
      <PageHeader
        title="Merchant Dashboard"
        action={
          <>
            <GigCoinBadge />
            {merchant ? (
              <>
                <Link to="/merchant-orders" className="text-xs font-semibold text-[var(--accent-ink)] ml-2">
                  Orders
                </Link>
                <Link to={`/merchants/${merchant.id}`} className="text-xs font-semibold text-[var(--accent-ink)] ml-2">
                  View store
                </Link>
              </>
            ) : null}
          </>
        }
      />
      <main className="flex-1 space-y-4 px-4 py-4">
        {error ? <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error.message}</p> : null}
        {merchant && merchant.lat == null ? (
          <p role="status" className="rounded-xl border border-warning-border bg-warning-soft p-3 text-sm font-semibold text-warning-ink">
            Add your store pin so customers can order
          </p>
        ) : null}
        {merchant && !merchant.gcashNumber ? (
          <p role="status" className="rounded-xl border border-warning-border bg-warning-soft p-3 text-sm font-semibold text-warning-ink">
            Add your GCash details so customers can pay you
          </p>
        ) : null}
        <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Merchant dashboard">
          <button type="button" role="tab" aria-selected={tab === 'storefront'} onClick={() => setTab('storefront')} className={`rounded-full py-2 text-xs font-bold ${tab === 'storefront' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Storefront</button>
          <button type="button" role="tab" aria-selected={tab === 'products'} disabled={!merchant} onClick={() => setTab('products')} className={`rounded-full py-2 text-xs font-bold ${tab === 'products' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Products</button>
        </div>

        {tab === 'storefront' ? (
          <form onSubmit={saveStorefront} className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-lg font-extrabold">{merchant ? 'Storefront details' : 'Create your merchant profile'}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-name">Store name</Label>
              <Input id="merchant-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-tagline">Tagline</Label>
              <Input id="merchant-tagline" value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="What makes your store special?" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Store banner</Label>
              {bannerPreview || bannerImage ? <img src={bannerPreview || bannerImage} alt="Store banner preview" className="h-36 w-full rounded-xl object-cover" /> : null}
              <input ref={bannerInput} type="file" accept="image/*" className="hidden" onChange={(event) => setBannerFile(event.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" onClick={() => bannerInput.current?.click()}><Camera aria-hidden="true" />Choose image</Button>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label id="merchant-categories-label" htmlFor="merchant-categories">Categories</Label>
              <p id="merchant-categories-hint" className="text-xs text-muted-foreground">Select all that apply</p>
              <div 
                id="merchant-categories" 
                className="flex flex-wrap gap-2 min-h-[44px] p-2 rounded-xl border border-border bg-background"
                role="group" 
                aria-labelledby="merchant-categories-label merchant-categories-hint"
                aria-describedby="merchant-categories-hint"
              >
                {MERCHANT_CATEGORIES.map((item) => {
                  const isSelected = categories.includes(item)
                  return (
                    <div
                      key={item}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    >
                      <span>{MERCHANT_CATEGORY_LABELS[item]}</span>
                      <ToggleSwitch
                        aria-label={MERCHANT_CATEGORY_LABELS[item]}
                        checked={isSelected}
                        onChange={(checked) => {
                          if (checked) {
                            setCategories([...categories, item])
                          } else if (categories.length > 1) {
                            setCategories(categories.filter((category) => category !== item))
                          } else {
                            toast.error('At least one category is required')
                          }
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-location">Barangay / City</Label>
              <LocationSelect id="merchant-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <LocationPinPicker
              label="Store location"
              value={storePin}
              onChange={setStorePin}
              height={200}
            />
            <div className="grid grid-cols-2 gap-2">
              <StepperInput
                id="merchant-prep-min"
                label="Prep min"
                value={prepTimeMin}
                onChange={(v) => {
                  const num = parseInt(v) || 0
                  setPrepTimeMin(String(num))
                  // Ensure prepMax >= prepMin
                  if (num > parseInt(prepTimeMax)) {
                    setPrepTimeMax(String(num))
                  }
                }}
                min={0}
                max={1440}
                step={5}
                required
              />
              <StepperInput
                id="merchant-prep-max"
                label="Prep max"
                value={prepTimeMax}
                onChange={(v) => {
                  const num = parseInt(v) || 0
                  setPrepTimeMax(String(num))
                  // Ensure prepMin <= prepMax
                  if (num < parseInt(prepTimeMin)) {
                    setPrepTimeMin(String(num))
                  }
                }}
                min={0}
                max={1440}
                step={5}
                required
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 cursor-pointer" onClick={() => setOpen24Hours(!open24Hours)}>
                <span className="text-sm font-semibold">Open 24 hours</span>
                <ToggleSwitch
                  aria-label="Open 24 hours"
                  checked={open24Hours}
                  onChange={setOpen24Hours}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="merchant-open-time">Opens at</Label>
                <Input id="merchant-open-time" type="time" value={openTime} onChange={(event) => setOpenTime(event.target.value)} disabled={open24Hours} required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="merchant-close-time">Closes at</Label>
                <Input id="merchant-close-time" type="time" value={closeTime} onChange={(event) => setCloseTime(event.target.value)} disabled={open24Hours} required />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {open24Hours
                ? 'Customers can order any time. The switch below pauses the store at any time.'
                : 'Customers can order between these times. The switch below pauses the store at any time.'}
            </p>

            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <h3 className="text-sm font-bold">GCash for payments</h3>
              <p className="text-xs text-muted-foreground">
                Customers see this only on their order's payment screen, never on your public page.
              </p>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="merchant-gcash-name">GCash account name</Label>
                <Input id="merchant-gcash-name" value={gcashAccountName} onChange={(event) => setGcashAccountName(event.target.value)} maxLength={100} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="merchant-gcash-number">GCash number</Label>
                <Input id="merchant-gcash-number" value={gcashNumber} onChange={(event) => setGcashNumber(event.target.value)} maxLength={20} inputMode="tel" placeholder="09XX XXX XXXX" />
              </div>
              <Label>GCash QR code</Label>
              {gcashQrUrl ? <img src={gcashQrUrl} alt="GCash QR preview" className="size-40 rounded-xl border border-border object-contain" /> : null}
              <input ref={gcashQrInput} type="file" accept="image/*" className="hidden" onChange={(event) => setGcashQrFile(event.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" onClick={() => gcashQrInput.current?.click()}>
                <Camera aria-hidden="true" />{gcashQrUrl ? 'Change QR code' : 'Upload QR code'}
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
                <span className="text-sm font-semibold">Store is open</span>
                <ToggleSwitch
                  aria-label="Store is open"
                  checked={isOpen}
                  onChange={setIsOpen}
                />
              </div>
            </div>
            <Button className="w-full font-bold" type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {merchant ? 'Save storefront' : 'Create storefront'}
            </Button>
            {merchant ? <Button type="button" variant="destructive" className="w-full" onClick={removeStorefront}><Trash2 aria-hidden="true" />Delete storefront</Button> : null}
          </form>
        ) : merchant ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Products</h2>
              <Button size="sm" onClick={() => { setIsAdding(true); setEditingProductId(null); }}><Plus aria-hidden="true" />Add product</Button>
            </div>
            {isAdding && (
              <InlineProductForm
                product={undefined}
                onSave={async (request) => { await saveProduct(request); setIsAdding(false); }}
                onCancel={() => setIsAdding(false)}
              />
            )}
            {merchant.products.length === 0 && !isAdding ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Add products to make your store discoverable.</p> : (
              <ul className="space-y-2">
                {[...merchant.products].sort((a, b) => a.sortOrder - b.sortOrder).map((product, index, list) => {
                  const isMoveBusy = moveBusy[product.id]
                  const effectiveStock = pendingStock[product.id] ?? product.inStock
                  const isEditing = editingProductId === product.id
                  return (
                    <li key={product.id} className="rounded-xl border border-border bg-card">
                      {isEditing ? (
                        <InlineProductForm
                          product={product}
                          onSave={async (request) => { await saveProduct(request); setEditingProductId(null); }}
                          onCancel={() => setEditingProductId(null)}
                          inline={true}
                        />
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-3 p-3">
                            <div className="min-w-0 flex-1 flex items-center gap-3">
                              {product.image ? <img src={product.image} alt="" className="size-14 rounded-lg object-cover" /> : <div className="size-14 rounded-lg bg-secondary" />}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold">{product.name}</p>
                                <p className="text-xs text-muted-foreground">₱{product.price}</p>
                              </div>
                            </div>
                            <ToggleSwitch
                              aria-label={effectiveStock ? 'Mark out of stock' : 'Mark in stock'}
                              checked={effectiveStock}
                              onChange={() => void toggleStock(product)}
                            />
                          </div>
                          <div className="border-t border-border flex items-center justify-between p-3">
                            <div className="flex items-center gap-1">
                              <Button
                                size="icon-sm"
                                variant="outline"
                                className="min-h-[36px] min-w-[36px]"
                                aria-label={`Move ${product.name} up`}
                                disabled={index === 0 || isMoveBusy}
                                onClick={() => void moveProduct(product, -1)}
                              >
                                <ArrowUp aria-hidden="true" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="outline"
                                className="min-h-[36px] min-w-[36px]"
                                aria-label={`Move ${product.name} down`}
                                disabled={index === list.length - 1 || isMoveBusy}
                                onClick={() => void moveProduct(product, 1)}
                              >
                                <ArrowDown aria-hidden="true" />
                              </Button>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                className="min-h-[36px] px-3 gap-1.5"
                                aria-label={`Edit ${product.name}`}
                                onClick={() => setEditingProductId(product.id)}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                <span className="text-xs font-medium">Edit</span>
                              </Button>
                              <Button
                                variant="destructive"
                                className="min-h-[36px] gap-1.5 border-destructive/25 bg-destructive/10 px-3 text-destructive hover:bg-destructive/20"
                                aria-label={`Delete ${product.name}`}
                                onClick={() => void deleteProduct(product)}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                                <span className="text-xs font-medium">Delete</span>
                              </Button>
                            </div>
                          </div>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ) : null}
      </main>
    </>
  )
}

function InlineProductForm({
  product,
  onSave,
  onCancel,
  inline = false,
}: {
  product?: MerchantProductDTO
  onSave: (request: MerchantProductRequest) => Promise<void>
  onCancel: () => void
  inline?: boolean
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [price, setPrice] = useState(String(product?.price ?? ''))
  const [inStock, setInStock] = useState(product?.inStock ?? true)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(product?.image ?? null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!file) {
      setPreview(product?.image ?? null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file, product?.image])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const uploaded = file ? await uploadMerchantProductImage(file) : product?.image ?? null
      await onSave({ name: name.trim(), description: description.trim() || null, image: uploaded, price: Number(price), inStock })
    } catch (error) {
      toast.error('Could not save product', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handlePhotoClick = () => inputRef.current?.click()

  const formClassName = inline
    ? 'space-y-3 p-4'
    : 'space-y-3 p-4 rounded-2xl border border-border bg-card'

  return (
    <form onSubmit={submit} className={formClassName}>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-name">Name</Label><Input id="product-name" value={name} onChange={(event) => setName(event.target.value)} required autoFocus /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-description">Description</Label><Input id="product-description" value={description} onChange={(event) => setDescription(event.target.value)} /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-price">Price (₱)</Label><Input id="product-price" type="number" inputMode="decimal" min={0.01} step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required className="appearance-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" /></div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product-photo">Product photo</Label>
        <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <div className="flex items-center gap-3">
          {preview ? (
            <img src={preview} alt="Preview" className="h-16 w-16 rounded-lg object-cover border border-border" />
          ) : (
            <div className="h-16 w-16 rounded-lg bg-secondary border border-dashed border-border flex items-center justify-center">
              <Camera className="size-6 text-muted-foreground" aria-hidden="true" />
            </div>
          )}
          <Button type="button" variant="outline" onClick={handlePhotoClick}>
            <Camera className="size-3.5" aria-hidden="true" />
            Change photo
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">In stock</span>
        <ToggleSwitch
          aria-label="In stock"
          checked={inStock}
          onChange={setInStock}
        />
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Save</Button>
      </div>
    </form>
  )
}
