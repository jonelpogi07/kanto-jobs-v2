import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plural } from '../src/lib/plural.ts'

test('plural picks the singular only for exactly one', () => {
  assert.equal(plural(1, 'gig', 'gigs'), '1 gig')
  assert.equal(plural(0, 'gig', 'gigs'), '0 gigs')
  assert.equal(plural(2, 'review', 'reviews'), '2 reviews')
})
