import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findExploreTabIntent, resolveSearchTab, searchTermForTab } from '../src/lib/explore-search.ts'

const intent = (query: string) => {
  const found = findExploreTabIntent(query)
  assert.ok(found, `expected a tab intent for "${query}"`)
  return found
}

test('stays on the current tab when it has matches', () => {
  assert.equal(resolveSearchTab('gigsters', intent('aircon'), 1), 'gigsters')
})

test('moves to the named tab when the current tab has no matches', () => {
  assert.equal(resolveSearchTab('gigsters', intent('aircon'), 0), 'services')
  assert.equal(resolveSearchTab('gigs', intent('tricycle'), 0), 'tricycle')
})

test('no intent keeps the current tab', () => {
  assert.equal(resolveSearchTab('gigs', undefined, 0), 'gigs')
})

test('keeps a real search word but drops a bare tab name', () => {
  assert.equal(searchTermForTab('aircon', intent('aircon')), 'aircon')
  assert.equal(searchTermForTab('looking for tricycle', intent('looking for tricycle')), '')
  assert.equal(searchTermForTab('gigster linis', intent('gigster linis')), 'linis')
})

test('a query that only names another tab switches even when the current tab has matches', () => {
  assert.equal(resolveSearchTab('gigs', intent('tricycle'), 3, 'tricycle'), 'tricycle')
  assert.equal(resolveSearchTab('gigsters', intent('aircon'), 1, 'aircon'), 'gigsters')
})
