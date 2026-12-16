// Pure helpers for Delivery rider orders. No React/DOM imports so node can run the check.
import { parseManilaDateTime } from './date-time.ts'
import type { CodStatusDTO, MerchantOrderStatus } from '@/types'

export interface OrderStep<S extends string = string> {
  status: S
  label: string
}

export type OrderViewer = 'client' | 'store' | 'rider'

/** Ordered happy path for Delivery orders paid online (client point of view). */
export const DELIVERY_STEPS: OrderStep<MerchantOrderStatus>[] = [
  { status: 'PENDING_MERCHANT', label: 'Waiting for the store' },
  { status: 'SEARCHING_RIDER', label: 'Finding a rider' },
  { status: 'PENDING_PAYMENT', label: 'Pay the store' },
  { status: 'PREPARING', label: 'Preparing your order' },
  { status: 'READY_FOR_PICKUP', label: 'Ready for rider pickup' },
  { status: 'PICKED_UP', label: 'Rider is on the way' },
  { status: 'DELIVERED', label: 'Delivered' },
]
/** COD orders skip the payment step. */
export const DELIVERY_STEPS_COD = DELIVERY_STEPS.filter((s) => s.status !== 'PENDING_PAYMENT')

/** Wording each user sees in their own point of view. */
const ROLE_STEP_LABELS: Record<OrderViewer, Partial<Record<MerchantOrderStatus, string>>> = {
  client: {},
  store: {
    PENDING_MERCHANT: 'Confirm the order',
    PENDING_PAYMENT: 'Waiting for the client to pay',
    PREPARING: 'Prepare the order',
    PICKED_UP: 'Rider picked up the order',
  },
  rider: {
    PENDING_PAYMENT: 'Waiting for the client to pay the store',
    PREPARING: 'Store is preparing the order',
    PICKED_UP: 'On the way to the client',
  },
}

/** Steps with labels written for the current viewer. COD orders skip the payment step. */
export function deliverySteps(viewer: OrderViewer, cod: boolean): OrderStep<MerchantOrderStatus>[] {
  return DELIVERY_STEPS.filter((s) => !cod || s.status !== 'PENDING_PAYMENT').map((s) => ({
    status: s.status,
    label: ROLE_STEP_LABELS[viewer][s.status] ?? s.label,
  }))
}

/** Position of status in steps; -1 for exits (cancelled, expired, rejected) and statuses the variant skips. */
export function stepIndex(steps: readonly OrderStep[], status: string): number {
  return steps.findIndex((s) => s.status === status)
}

export function formatPeso(n: number): string {
  const d = Number.isInteger(n) ? 0 : 2
  return `₱${n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`
}

/** Why COD is unavailable, or null when the client can pick it. */
export function codBadgeText(c: CodStatusDTO): string | null {
  if (!c.unlocked) return `Complete ${c.unlockAt - c.deliveredCount} more paid orders to unlock COD`
  if (!c.withinCap) return `COD is available for orders up to ${formatPeso(c.maxTotal)}`
  return null
}

/** How the open-orders list is ordered. 'server' keeps the order the server sent. */
export type OrderSort = 'server' | 'new' | 'fee' | 'payment'

/**
 * Ordered copy of the open orders. 'payment' puts orders the client already paid online above
 * COD ones (the money is certain), then the highest fee first.
 */
export function sortOpenOrders<
  T extends { paymentMethod: string; deliveryFee: number; searchStartedAt: string },
>(jobs: readonly T[], sort: OrderSort): T[] {
  if (sort === 'server') return [...jobs]
  const codLast = (job: T) => (job.paymentMethod === 'COD' ? 1 : 0)
  return [...jobs].sort((a, b) =>
    sort === 'fee'
      ? b.deliveryFee - a.deliveryFee
      : sort === 'payment'
        ? codLast(a) - codLast(b) || b.deliveryFee - a.deliveryFee
        : b.searchStartedAt.localeCompare(a.searchStartedAt))
}

/** A rider location older than 2 minutes is stale. */
export function locationFreshness(updatedAt: string, now: Date): 'live' | 'stale' {
  return now.getTime() - (parseManilaDateTime(updatedAt)?.getTime() ?? 0) > 120_000 ? 'stale' : 'live'
}

/** Orders that ended without delivery: cancelled, expired, or declined by the store. */
/** Statuses where a rider may be attached and the order is still moving. */
export const IN_FLIGHT_ORDER_STATUSES = ['SEARCHING_RIDER', 'PENDING_PAYMENT', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP']

/** The store's delivery fee handover applies to online orders only; COD settles at the door. */
export function riderFeeOwed(order: { paymentMethod: string; riderFeePaidAt: string | null }): boolean {
  return order.paymentMethod !== 'COD' && !order.riderFeePaidAt
}

/** Short ETA line for the client or store; null when there is no estimate. Before pickup the estimate covers the whole trip. */
export function etaLabel(viewer: 'client' | 'store', status: string, minutes: number | null | undefined): string | null {
  if (minutes == null) return null
  const n = `${Math.max(1, Math.round(minutes))} min`
  if (status === 'PICKED_UP') return viewer === 'client' ? `About ${n} away` : `About ${n} to the client`
  return viewer === 'client' ? `Rider is about ${n} from your door` : `Delivery in about ${n}`
}

const CLOSED_STATUSES = ['CANCELLED', 'EXPIRED', 'REJECTED_BY_MERCHANT']

export function isClosedOrder(status: string): boolean {
  return CLOSED_STATUSES.includes(status)
}

/** Whole seconds until deadline, never negative; 0 when there is no deadline. */
export function secondsLeft(deadline: string | null | undefined, now: Date): number {
  if (!deadline) return 0
  return Math.max(0, Math.ceil(((parseManilaDateTime(deadline)?.getTime() ?? now.getTime()) - now.getTime()) / 1000))
}
