import { test } from 'node:test'
import assert from 'node:assert/strict'
import { kmBetween, distanceLabel } from '../src/lib/geo.ts'

test('kmBetween rounds a straight-line distance to 0.1 km', () => {
  assert.equal(kmBetween({ lat: 15.49, lng: 120.59 }, { lat: 15.5, lng: 120.59 }), 1.1)
})

test('kmBetween is null when either pin is missing', () => {
  assert.equal(kmBetween(null, { lat: 15.5, lng: 120.59 }), null)
  assert.equal(kmBetween({ lat: 15.49, lng: 120.59 }, null), null)
})

test('distanceLabel reads like "1.1 km away", and "Under 0.1 km away" for next door', () => {
  assert.equal(distanceLabel(1.1), '1.1 km away')
  assert.equal(distanceLabel(12), '12.0 km away')
  assert.equal(distanceLabel(0), 'Under 0.1 km away')
})
