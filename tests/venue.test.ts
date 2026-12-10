import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VENUE_COPY, shouldSaveHomePin, venueReminder } from '../src/lib/venue.ts'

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

test('open gig help says only the hired gigster sees the pin', () => {
  assert.equal(VENUE_COPY.gig.help, 'Only the gigster you hire will see this pin.')
})

test('delivery and service show a reminder while the home pin is used', () => {
  assert.equal(
    venueReminder('delivery', true),
    'Delivering to your home pin. Change it if this order goes somewhere else.',
  )
  assert.equal(
    venueReminder('service', true),
    'Booking at your home pin. Change it if the service happens somewhere else.',
  )
})

test('no reminder for another place, or for kinds without one', () => {
  assert.equal(venueReminder('delivery', false), null)
  assert.equal(venueReminder('service', false), null)
  assert.equal(venueReminder('gig', true), null)
  assert.equal(venueReminder('gigster', true), null)
})
