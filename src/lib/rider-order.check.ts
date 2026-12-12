// Self-check for rider-order.ts. Run: node src/lib/rider-order.check.ts
import assert from 'node:assert/strict'
import type { CodStatusDTO } from '@/types'
import {
  DELIVERY_STEPS,
  DELIVERY_STEPS_COD,
  PABILI_STEPS,
  PABILI_STEPS_COD,
  codAmountDue,
  codBadgeText,
  formatPeso,
  isClosedOrder,
  locationFreshness,
  secondsLeft,
  stepIndex,
} from './rider-order.ts'

const cod = (c: Partial<CodStatusDTO>) =>
  ({ deliveredCount: 0, unlockAt: 3, unlocked: false, maxTotal: 1000, withinCap: true, message: null, ...c }) as CodStatusDTO

assert.equal(codBadgeText(cod({ deliveredCount: 1 })), 'Complete 2 more paid orders to unlock COD')
assert.equal(codBadgeText(cod({ deliveredCount: 3, unlocked: true, withinCap: false })), 'COD is available for orders up to ₱1,000')
assert.equal(codBadgeText(cod({ deliveredCount: 3, unlocked: true })), null)

assert.equal(stepIndex(DELIVERY_STEPS, 'PICKED_UP'), 5)
assert.equal(stepIndex(DELIVERY_STEPS_COD, 'PICKED_UP'), 4)
assert.equal(stepIndex(PABILI_STEPS, 'DELIVERING'), 3)
assert.equal(stepIndex(PABILI_STEPS_COD, 'DELIVERING'), 2)
assert.equal(stepIndex(DELIVERY_STEPS, 'CANCELLED'), -1)
assert.equal(stepIndex(DELIVERY_STEPS_COD, 'PENDING_PAYMENT'), -1)

const now = new Date('2026-12-12T10:00:00+08:00')
assert.equal(locationFreshness('2026-12-12T09:58:00', now), 'live') // exactly 120 s
assert.equal(locationFreshness('2026-12-12T09:57:59', now), 'stale') // 121 s

assert.equal(secondsLeft('2026-12-12T10:01:00', now), 60)
assert.equal(secondsLeft('2026-12-12T09:00:00', now), 0)
assert.equal(secondsLeft(null, now), 0)

assert.equal(isClosedOrder('CANCELLED'), true)
assert.equal(isClosedOrder('REJECTED_BY_MERCHANT'), true)
assert.equal(isClosedOrder('DELIVERED'), false)
assert.equal(isClosedOrder('SEARCHING_RIDER'), false)

assert.equal(formatPeso(39), '₱39')
assert.equal(formatPeso(1250.5), '₱1,250.50')

assert.deepEqual(codAmountDue({ totalPayable: 539, deliveryFee: 39 }, false), { amount: 539, upTo: false })
assert.deepEqual(codAmountDue({ totalPayable: 539, deliveryFee: 39, actualItemTotal: null }, true), { amount: 539, upTo: true })
assert.deepEqual(codAmountDue({ totalPayable: 539, deliveryFee: 39, actualItemTotal: 420 }, true), { amount: 459, upTo: false })

console.log('rider-order.check: ok')
