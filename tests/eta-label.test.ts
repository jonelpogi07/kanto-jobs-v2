import { test } from 'node:test'
import assert from 'node:assert/strict'
import { etaLabel } from '../src/lib/rider-order.ts'

test('etaLabel is null without an estimate', () => {
  assert.equal(etaLabel('client', 'PREPARING', null), null)
  assert.equal(etaLabel('store', 'PICKED_UP', undefined), null)
})

test('etaLabel words the estimate by viewer and pickup state', () => {
  assert.equal(etaLabel('client', 'READY_FOR_PICKUP', 12), 'Rider is about 12 min from your door')
  assert.equal(etaLabel('store', 'PREPARING', 12), 'Delivery in about 12 min')
  assert.equal(etaLabel('client', 'PICKED_UP', 0), 'About 1 min away')
  assert.equal(etaLabel('store', 'PICKED_UP', 7), 'About 7 min to the client')
})
