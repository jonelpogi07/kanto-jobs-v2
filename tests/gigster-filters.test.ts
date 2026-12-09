import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchesGigsterFilters } from '../src/lib/gigster-filters.ts'

const none = { rateType: [], availableDays: [] }

test('empty filters match everyone', () => {
  assert.equal(matchesGigsterFilters({ rateType: null, availableDays: [] }, none), true)
})

test('rate type filter', () => {
  assert.equal(matchesGigsterFilters({ rateType: 'per_gig', availableDays: [] }, { ...none, rateType: ['hourly'] }), false)
  assert.equal(matchesGigsterFilters({ rateType: 'both', availableDays: [] }, { ...none, rateType: ['hourly'] }), true)
  assert.equal(matchesGigsterFilters({ rateType: null, availableDays: [] }, { ...none, rateType: ['per_gig'] }), false)
})

test('available days filter', () => {
  assert.equal(matchesGigsterFilters({ rateType: null, availableDays: ['Mon'] }, { ...none, availableDays: ['Mon', 'Tue'] }), true)
  assert.equal(matchesGigsterFilters({ rateType: null, availableDays: [] }, { ...none, availableDays: ['Mon'] }), false)
  assert.equal(matchesGigsterFilters({ rateType: null, availableDays: ['Sat'] }, { ...none, availableDays: ['Mon'] }), false)
})
