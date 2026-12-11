import type { MerchantOrderDTO, MerchantOrderStatus } from '@/types'

export const ORDER_STATUS_LABELS: Record<MerchantOrderStatus, string> = {
  PENDING_PAYMENT: 'Waiting for payment check',
  AWAITING_MERCHANT: 'Waiting for store to accept',
  FINDING_RIDER: 'Finding a rider',
  RIDER_ACCEPTED: 'Rider on the way to the store',
  PREPARING: 'Store is preparing your order',
  OUT_FOR_DELIVERY: 'On the way to you',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
}

/** Client wording for the status line; the store name is spliced in where the copy needs it. */
export function clientStatusCopy(order: Pick<MerchantOrderDTO, 'status' | 'merchantName'>): string {
  return order.status === 'AWAITING_MERCHANT' ? `Waiting for ${order.merchantName} to accept` : ORDER_STATUS_LABELS[order.status]
}

export function refundLine(order: Pick<MerchantOrderDTO, 'refundStatus' | 'refundReference'>): string | null {
  if (order.refundStatus === 'OWED') return 'Refund owed'
  if (order.refundStatus === 'REFUNDED') return `Refunded · ref ${order.refundReference ?? ''}`.trim()
  return null
}

export function payoutLine(order: Pick<MerchantOrderDTO, 'payoutStatus' | 'itemSubtotal' | 'payoutReference'>): string | null {
  if (order.payoutStatus === 'AWAITING_PAYOUT') return 'Awaiting payout'
  if (order.payoutStatus === 'PAID_TO_MERCHANT') return `Paid ₱${order.itemSubtotal.toFixed(2)} · ref ${order.payoutReference ?? ''}`.trim()
  return null
}

/** "42 min left" / "1 h 5 min left" / "expired"; the page revalidates on a poll, so no ticking timer is needed. */
export function countdownLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'expired'
  const mins = Math.ceil(ms / 60_000)
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min left` : `${mins} min left`
}
