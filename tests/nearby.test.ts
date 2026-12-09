import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_BROWSE_RADIUS_KM,
  DEFAULT_POST_RADIUS_KM,
  distanceLabel,
  emptyStateReason,
  radiusLabel,
  sortByNearest,
} from '../src/lib/nearby.ts'

test('radio presets: browsing starts at 3 km, posting at 1 km', () => {
  assert.equal(DEFAULT_BROWSE_RADIUS_KM, 3)
  assert.equal(DEFAULT_POST_RADIUS_KM, 1)
})

test('radiusLabel shows km or Any', () => {
  assert.equal(radiusLabel(3), '3 km')
  assert.equal(radiusLabel(1), '1 km')
  assert.equal(radiusLabel(null), 'Any')
})

test('distanceLabel rounds to one decimal under 10 km', () => {
  assert.equal(distanceLabel(0.55), '0.6 km away')
  assert.equal(distanceLabel(0.99), '1.0 km away')
  assert.equal(distanceLabel(0.3), '0.3 km away')
  assert.equal(distanceLabel(12.3), '12 km away')
  assert.equal(distanceLabel(null), null)
  assert.equal(distanceLabel(undefined), null)
})

test('empty state tells the real reason', () => {
  assert.equal(emptyStateReason({ hasPin: false, counted: 0, afterFilters: 0 }), 'no-pin')
  assert.equal(emptyStateReason({ hasPin: true, counted: 0, afterFilters: 0 }), 'none-within-radius')
  assert.equal(emptyStateReason({ hasPin: true, counted: 4, afterFilters: 0 }), 'hidden-by-filters')
  assert.equal(emptyStateReason({ hasPin: true, counted: 4, afterFilters: 2 }), null)
})

test('sortByNearest puts the closest first and no distance last', () => {
  const sorted = sortByNearest([
    { id: 'a', distanceKm: null },
    { id: 'b', distanceKm: 0.8 },
    { id: 'c', distanceKm: 0.3 },
  ])
  assert.deepEqual(sorted.map((item) => item.id), ['c', 'b', 'a'])
})
