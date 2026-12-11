import { Link } from 'react-router'
import { useMyMerchantOrders } from '@/hooks/use-api'
import { ORDER_STATUS_LABELS } from '@/lib/merchant-order'

export function MyOrders() {
  const { data } = useMyMerchantOrders()
  const orders = data?.content ?? []
  if (orders.length === 0) return null
  return (
    <section aria-label="My orders" className="flex flex-col gap-2">
      <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{`My orders (${orders.length})`}</h2>
      {orders.map((order) => (
        <Link key={order.id} to={`/orders/${order.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{order.merchantName}</p>
            <p className="truncate text-xs text-muted-foreground">{ORDER_STATUS_LABELS[order.status]} · ₱{order.itemSubtotal.toFixed(2)}</p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-[var(--accent-ink)]">View</span>
        </Link>
      ))}
    </section>
  )
}
