// Self-check for tricycle-place.ts. Run: node src/lib/tricycle-place.check.ts
import assert from 'node:assert/strict'
import { cleanTricycleTitle, pinHeadline, pinPlace, pinSubLabel, tripDistanceLabel } from './tricycle-place.ts'
import { kmBetween } from './geo.ts'

assert.equal(pinPlace({ lat: 0, lng: 0, barangay: 'Banaba', city: 'Bamban' }), 'Brgy. Banaba')
assert.equal(pinPlace({ lat: 0, lng: 0 }), null)
assert.equal(pinSubLabel({ lat: 0, lng: 0, label: '  ' }, 'dropoff'), 'Drop-off pin')
assert.equal(pinSubLabel({ lat: 0, lng: 0 }, 'pickup'), 'Pickup pin')
assert.equal(pinSubLabel({ lat: 0, lng: 0, label: 'Banaba Elementary School' }, 'dropoff'), 'Banaba Elementary School')
assert.equal(pinHeadline({ lat: 0, lng: 0, barangay: 'Banaba' }, 'dropoff'), 'Brgy. Banaba')
assert.equal(pinHeadline({ lat: 0, lng: 0, label: 'Plaza' }, 'pickup'), 'Plaza')

const a = { lat: 15.2745, lng: 120.5211 }
const b = { lat: 15.295, lng: 120.53 }
assert.equal(tripDistanceLabel(a, b), `about ${kmBetween(a, b)!.toFixed(1)} km`)
assert.equal(tripDistanceLabel(a, a), 'about 0.1 km')
assert.equal(tripDistanceLabel(null, a), null)

assert.equal(
  cleanTricycleTitle('Pasakay: 15.2745, 120.5211 → Banaba Elementary School'),
  'Pasakay: Pickup pin → Banaba Elementary School',
)
assert.equal(
  cleanTricycleTitle('Pasakay: 15.4900, 120.5900 → 15.5000, 120.6000'),
  'Pasakay: Pickup pin → Drop-off pin',
)
assert.equal(cleanTricycleTitle('Pasakay: Brgy. San Nicolas → Brgy. Banaba'), 'Pasakay: Brgy. San Nicolas → Brgy. Banaba')
console.log('tricycle-place: ok')
