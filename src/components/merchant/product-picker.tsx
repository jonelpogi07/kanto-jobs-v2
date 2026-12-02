import { Minus, Plus } from 'lucide-react'
import type { MerchantProductDTO } from '@/types'

export interface ProductSelection {
  quantity: number
  notes: string
}

export function ProductPicker({
  products,
  selection,
  onChange,
}: {
  products: MerchantProductDTO[]
  selection: Record<number, ProductSelection>
  onChange: (productId: number, value: ProductSelection | null) => void
}) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {products.map((product) => {
        const quantity = selection[product.id]?.quantity ?? 0
        return (
          <li key={product.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="aspect-square bg-secondary">
              {product.image ? <img src={product.image} alt="" className="size-full object-cover" /> : null}
            </div>
            <div className="flex flex-col gap-2 p-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold">{product.name}</h3>
                <p className="line-clamp-2 min-h-8 text-[11px] text-muted-foreground">{product.description}</p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold">₱{product.price}</span>
                {product.inStock ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="flex size-7 items-center justify-center rounded-full border border-border"
                      aria-label={`Remove one ${product.name}`}
                      disabled={quantity === 0}
                      onClick={() => onChange(product.id, quantity <= 1 ? null : { ...selection[product.id], quantity: quantity - 1 })}
                    >
                      <Minus className="size-3" aria-hidden="true" />
                    </button>
                    <span className="w-4 text-center text-xs font-bold">{quantity}</span>
                    <button
                      type="button"
                      className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      aria-label={`Add one ${product.name}`}
                      onClick={() => onChange(product.id, { quantity: quantity + 1, notes: selection[product.id]?.notes ?? '' })}
                    >
                      <Plus className="size-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] font-bold text-muted-foreground">Out of stock</span>
                )}
              </div>
              {quantity > 0 ? (
                <label className="flex flex-col gap-1 text-[10px] font-semibold text-muted-foreground">
                  Item notes
                  <input
                    value={selection[product.id]?.notes ?? ''}
                    onChange={(event) => onChange(product.id, { quantity, notes: event.target.value.slice(0, 200) })}
                    maxLength={200}
                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-normal text-foreground"
                    placeholder="Optional"
                  />
                </label>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
