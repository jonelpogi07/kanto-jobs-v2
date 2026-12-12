import { Link } from 'react-router'
import { useMyRiderOrders } from '@/hooks/use-api'
import { formatPeso } from '@/lib/rider-order'

const STATUS_LABELS: Record<string, string> = {
  PENDING_MERCHANT: 'Waiting for store',
  SEARCHING_RIDER: 'Finding a rider',
  PENDING_PAYMENT: 'Pay your rider',
  PREPARING: 'Preparing',
  READY_FOR_PICKUP: 'Ready for pickup',
  PICKED_UP: 'On the way',
  BUYING: 'Rider is buying',
  DELIVERING: 'On the way',
  DELIVERED: 'Delivered',
  REJECTED_BY_MERCHANT: 'Declined by store',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
}

export function MyOrders() {
  const { data } = useMyRiderOrders()
  const orders = [
    ...(data?.delivery ?? []).map((order) => ({
      key: `delivery-${order.id}`,
      to: `/orders/${order.id}`,
      title: order.merchantName,
      kind: 'Delivery',
      status: order.status,
      total: order.totalPayable,
      createdAt: order.createdAt,
    })),
    ...(data?.pabili ?? []).map((order) => ({
      key: `pabili-${order.id}`,
      to: `/pabili/${order.id}`,
      title: order.pickupLabel ?? 'Pabili',
      kind: 'Pabili',
      status: order.status,
      total: order.totalPayable,
      createdAt: order.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  if (orders.length === 0) return null
  return (
    <section aria-label="My orders" className="flex flex-col gap-2">
      <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{`My orders (${orders.length})`}</h2>
      {orders.map((order) => (
        <Link key={order.key} to={order.to} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{order.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              {order.kind} · {STATUS_LABELS[order.status] ?? order.status} · {formatPeso(order.total)}
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-[var(--accent-ink)]">View</span>
        </Link>
      ))}
    </section>
  )
}
