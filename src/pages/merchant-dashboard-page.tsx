import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Camera, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { PageHeader } from '@/components/layout/app-shell'
import { useMyMerchant, useRefreshAll } from '@/hooks/use-api'
import { MERCHANT_CATEGORIES, MERCHANT_CATEGORY_LABELS } from '@/lib/format'
import { LOCATIONS } from '@/lib/locations'
import { api } from '@/services/api'
import { uploadMerchantImage, uploadMerchantProductImage } from '@/lib/upload'
import type { MerchantCategory, MerchantProductDTO, MerchantProductRequest } from '@/types'
import { useDocumentTitle } from '@/hooks/use-document-title'

export function MerchantDashboardPage() {
  const { data: merchant, isLoading, error } = useMyMerchant()
  const refreshAll = useRefreshAll()
  const [tab, setTab] = useState<'storefront' | 'products'>('storefront')
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [bannerImage, setBannerImage] = useState('')
  const [category, setCategory] = useState<MerchantCategory>('FOOD')
  const [locationKey, setLocationKey] = useState(`${LOCATIONS[0].barangay}|${LOCATIONS[0].city}`)
  const [isOpen, setIsOpen] = useState(true)
  const [prepTimeMin, setPrepTimeMin] = useState('15')
  const [prepTimeMax, setPrepTimeMax] = useState('20')
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [bannerPreview, setBannerPreview] = useState('')
  const bannerInput = useRef<HTMLInputElement>(null)
  const [editingProduct, setEditingProduct] = useState<MerchantProductDTO | null | undefined>(undefined)
  const [productBusy, setProductBusy] = useState(false)
  useDocumentTitle('Merchant Dashboard')

  useEffect(() => {
    if (!merchant) return
    setName(merchant.name)
    setTagline(merchant.tagline ?? '')
    setBannerImage(merchant.bannerImage ?? '')
    setCategory(merchant.category)
    setLocationKey(`${merchant.barangay}|${merchant.city}`)
    setIsOpen(merchant.isOpen)
    setPrepTimeMin(String(merchant.prepTimeMin))
    setPrepTimeMax(String(merchant.prepTimeMax))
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
    const [barangay, city] = locationKey.split('|')
    setSaving(true)
    try {
      const image = bannerFile ? await uploadMerchantImage(bannerFile) : bannerImage || null
      const request = {
        name: name.trim(),
        tagline: tagline.trim() || null,
        bannerImage: image,
        category,
        barangay,
        city,
        isOpen,
        prepTimeMin: Number(prepTimeMin),
        prepTimeMax: Number(prepTimeMax),
      }
      if (merchant) await api.merchants.update(merchant.id, request)
      else await api.merchants.create(request)
      setBannerImage(image ?? '')
      setBannerFile(null)
      if (bannerInput.current) bannerInput.current.value = ''
      await refreshAll()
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
      await refreshAll()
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
    if (editingProduct) await api.merchants.updateProduct(merchant.id, editingProduct.id, request)
    else await api.merchants.addProduct(merchant.id, request)
    await refreshAll()
    setEditingProduct(undefined)
    toast.success(editingProduct ? 'Product updated' : 'Product added')
  }

  async function toggleStock(product: MerchantProductDTO) {
    if (!merchant) return
    setProductBusy(true)
    try {
      await api.merchants.setProductStock(merchant.id, product.id, !product.inStock)
      await refreshAll()
    } catch (stockError) {
      toast.error('Could not update stock', {
        description: stockError instanceof Error ? stockError.message : 'Please try again.',
      })
    } finally {
      setProductBusy(false)
    }
  }

  async function deleteProduct(product: MerchantProductDTO) {
    if (!merchant || !window.confirm(`Delete "${product.name}"?`)) return
    try {
      await api.merchants.removeProduct(merchant.id, product.id)
      await refreshAll()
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
    setProductBusy(true)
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
      await refreshAll()
    } catch (moveError) {
      toast.error('Could not reorder products', {
        description: moveError instanceof Error ? moveError.message : 'Please try again.',
      })
    } finally {
      setProductBusy(false)
    }
  }

  if (isLoading) return <div className="flex flex-1 items-center justify-center" role="status"><Loader2 className="size-6 animate-spin" aria-hidden="true" /></div>

  return (
    <>
      <PageHeader title="Merchant Dashboard" action={merchant ? <Link to={`/merchants/${merchant.id}`} className="text-xs font-semibold text-[var(--accent-ink)]">View store</Link> : null} />
      <main className="flex-1 space-y-4 px-4 py-4">
        {error ? <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error.message}</p> : null}
        <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Merchant dashboard">
          <button type="button" role="tab" aria-selected={tab === 'storefront'} onClick={() => setTab('storefront')} className={`rounded-full py-2 text-xs font-bold ${tab === 'storefront' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Storefront</button>
          <button type="button" role="tab" aria-selected={tab === 'products'} disabled={!merchant} onClick={() => setTab('products')} className={`rounded-full py-2 text-xs font-bold ${tab === 'products' ? 'bg-background shadow' : 'text-muted-foreground'}`}>Products</button>
        </div>

        {tab === 'storefront' ? (
          <form onSubmit={saveStorefront} className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <h2 className="text-lg font-extrabold">{merchant ? 'Storefront details' : 'Create your merchant profile'}</h2>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-name">Store name</Label>
              <Input id="merchant-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-tagline">Tagline</Label>
              <Input id="merchant-tagline" value={tagline} onChange={(event) => setTagline(event.target.value)} maxLength={500} placeholder="What makes your store special?" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Store banner</Label>
              {bannerPreview || bannerImage ? <img src={bannerPreview || bannerImage} alt="Store banner preview" className="h-36 w-full rounded-xl object-cover" /> : null}
              <input ref={bannerInput} type="file" accept="image/*" className="hidden" onChange={(event) => setBannerFile(event.target.files?.[0] ?? null)} />
              <Button type="button" variant="outline" onClick={() => bannerInput.current?.click()}><Camera aria-hidden="true" />Choose image</Button>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-category">Category</Label>
              <select id="merchant-category" value={category} onChange={(event) => setCategory(event.target.value as MerchantCategory)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm">
                {MERCHANT_CATEGORIES.map((item) => <option key={item} value={item}>{MERCHANT_CATEGORY_LABELS[item]}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="merchant-location">Barangay / City</Label>
              <LocationSelect id="merchant-location" value={locationKey} onValueChange={setLocationKey} required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1.5"><Label htmlFor="merchant-prep-min">Prep min</Label><Input id="merchant-prep-min" type="number" min={1} max={1440} value={prepTimeMin} onChange={(event) => setPrepTimeMin(event.target.value)} required /></div>
              <div className="flex flex-col gap-1.5"><Label htmlFor="merchant-prep-max">Prep max</Label><Input id="merchant-prep-max" type="number" min={1} max={1440} value={prepTimeMax} onChange={(event) => setPrepTimeMax(event.target.value)} required /></div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={isOpen} onChange={(event) => setIsOpen(event.target.checked)} />
              Store is open
            </label>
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
              <Button size="sm" onClick={() => setEditingProduct(null)}><Plus aria-hidden="true" />Add product</Button>
            </div>
            {editingProduct !== undefined ? (
              <MerchantProductEditor key={editingProduct?.id ?? 'new'} product={editingProduct ?? undefined} onSave={saveProduct} onCancel={() => setEditingProduct(undefined)} />
            ) : null}
            {merchant.products.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Add products to make your store discoverable.</p> : (
              <ul className="space-y-2">
                {[...merchant.products].sort((a, b) => a.sortOrder - b.sortOrder).map((product, index, list) => (
                  <li key={product.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                    {product.image ? <img src={product.image} alt="" className="size-14 rounded-lg object-cover" /> : <div className="size-14 rounded-lg bg-secondary" />}
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{product.name}</p><p className="text-xs text-muted-foreground">₱{product.price} · {product.inStock ? 'In stock' : 'Out of stock'}</p></div>
                    <div className="flex flex-col gap-1">
                      <Button size="icon-sm" variant="outline" aria-label={`Move ${product.name} up`} disabled={index === 0 || productBusy} onClick={() => void moveProduct(product, -1)}><ArrowUp aria-hidden="true" /></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`Move ${product.name} down`} disabled={index === list.length - 1 || productBusy} onClick={() => void moveProduct(product, 1)}><ArrowDown aria-hidden="true" /></Button>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button size="icon-sm" variant="outline" aria-label={`Edit ${product.name}`} onClick={() => setEditingProduct(product)}><Pencil aria-hidden="true" /></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`${product.inStock ? 'Mark' : 'Restock'} ${product.name}`} disabled={productBusy} onClick={() => void toggleStock(product)}><span className="text-[9px]">{product.inStock ? 'OUT' : 'IN'}</span></Button>
                      <Button size="icon-sm" variant="outline" aria-label={`Delete ${product.name}`} onClick={() => void deleteProduct(product)}><Trash2 aria-hidden="true" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </main>
    </>
  )
}

function MerchantProductEditor({
  product,
  onSave,
  onCancel,
}: {
  product?: MerchantProductDTO
  onSave: (request: MerchantProductRequest) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [image, setImage] = useState(product?.image ?? '')
  const [price, setPrice] = useState(String(product?.price ?? ''))
  const [inStock, setInStock] = useState(product?.inStock ?? true)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const uploaded = file ? await uploadMerchantProductImage(file) : image || null
      await onSave({ name: name.trim(), description: description.trim() || null, image: uploaded, price: Number(price), inStock })
    } catch (error) {
      toast.error('Could not save product', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="font-bold">{product ? 'Edit product' : 'Add product'}</h3>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-name">Name</Label><Input id="product-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-description">Description</Label><Input id="product-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} /></div>
      <div className="flex flex-col gap-1.5"><Label htmlFor="product-price">Price (₱)</Label><Input id="product-price" type="number" min={0.01} step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required /></div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}><Camera aria-hidden="true" />{file?.name ?? 'Choose product photo'}</Button>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={(event) => setInStock(event.target.checked)} />In stock</label>
      <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={onCancel}>Cancel</Button><Button type="submit" className="flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}Save</Button></div>
    </form>
  )
}
