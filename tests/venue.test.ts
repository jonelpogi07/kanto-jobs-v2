import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VENUE_COPY, shouldSaveHomePin } from '../src/lib/venue.ts'

test('no home-pin save when the account already has one', () => {
  assert.equal(shouldSaveHomePin({ hasHome: true, saveAsHome: true }), false)
})

test('saves the venue as home pin when there is none and the box is ticked', () => {
  assert.equal(shouldSaveHomePin({ hasHome: false, saveAsHome: true }), true)
})

test('no home-pin save when the box is unticked', () => {
  assert.equal(shouldSaveHomePin({ hasHome: false, saveAsHome: false }), false)
})

test('each venue kind has its own title', () => {
  const titles = Object.values(VENUE_COPY).map((copy) => copy.title)
  assert.equal(new Set(titles).size, titles.length)
})
