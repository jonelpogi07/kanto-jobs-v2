// Self-check for explore-search.ts. Run: node src/lib/explore-search.check.ts
import assert from 'node:assert/strict'
import { findExploreTabIntent } from './explore-search.ts'

assert.equal(findExploreTabIntent('deliver orders')?.tab, 'orders')
assert.equal(findExploreTabIntent('pasakay'), undefined)
assert.equal(findExploreTabIntent('tricycle'), undefined)

console.log('explore-search ok')
