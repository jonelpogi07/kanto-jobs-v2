// Pure helpers for Delivery/Pabili rider orders. No React/DOM imports so node can run the check.
import { parseManilaDateTime } from './date-time.ts'
import type { CodStatusDTO, MerchantOrderStatus, PabiliOrderStatus } from '@/types'

export interface OrderStep<S extends string = string> {
  status: S
  label: string
}

/** Ordered happy path for Delivery orders paid online. */
export const DELIVERY_STEPS: OrderStep<MerchantOrderStatus>[] = [
  { status: 'PENDING_MERCHANT', label: 'Waiting for store' },
  { status: 'SEARCHING_RIDER', label: 'Finding a rider' },
  { status: 'PENDING_PAYMENT', label: 'Pay your rider' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'READY_FOR_PICKUP', label: 'Ready for pickup' },
  { status: 'PICKED_UP', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
]
export const PABILI_STEPS: OrderStep<PabiliOrderStatus>[] = [
  { status: 'SEARCHING_RIDER', label: 'Finding a rider' },
  { status: 'PENDING_PAYMENT', label: 'Pay your rider' },
  { status: 'BUYING', label: 'Rider is buying' },
  { status: 'DELIVERING', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
]
/** COD orders skip the payment step. */
export const DELIVERY_STEPS_COD = DELIVERY_STEPS.filter((s) => s.status !== 'PENDING_PAYMENT')
export const PABILI_STEPS_COD = PABILI_STEPS.filter((s) => s.status !== 'PENDING_PAYMENT')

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

/** A rider location older than 2 minutes is stale. */
export function locationFreshness(updatedAt: string, now: Date): 'live' | 'stale' {
  return now.getTime() - (parseManilaDateTime(updatedAt)?.getTime() ?? 0) > 120_000 ? 'stale' : 'live'
}

/** Orders that ended without delivery: cancelled, expired, or declined by the store. */
const CLOSED_STATUSES = ['CANCELLED', 'EXPIRED', 'REJECTED_BY_MERCHANT']

export function isClosedOrder(status: string): boolean {
  return CLOSED_STATUSES.includes(status)
}

/** Whole seconds until deadline, never negative; 0 when there is no deadline. */
export function secondsLeft(deadline: string | null | undefined, now: Date): number {
  if (!deadline) return 0
  return Math.max(0, Math.ceil(((parseManilaDateTime(deadline)?.getTime() ?? now.getTime()) - now.getTime()) / 1000))
}

/**
 * Cash the client hands over at the door. Pabili totalPayable is budget + fee, so once the receipt
 * is in the rider collects the actual items + fee instead; before it, the budget is only a ceiling.
 */
export function codAmountDue(
  order: { totalPayable: number; deliveryFee: number; actualItemTotal?: number | null },
  pabili: boolean,
): { amount: number; upTo: boolean } {
  if (order.actualItemTotal != null) return { amount: order.actualItemTotal + order.deliveryFee, upTo: false }
  return { amount: order.totalPayable, upTo: pabili }
}
