// Self-check for header-collapse.ts. Run: node src/lib/header-collapse.check.ts
import assert from 'node:assert/strict'
import { canCollapseHeader } from './header-collapse.ts'

const NEAR_TOP = 80
// Two short gigs: the feed barely scrolls, hiding the header would squash the range and bounce it back.
assert.equal(canCollapseHeader(60, 100, NEAR_TOP), false)
assert.equal(canCollapseHeader(150, 100, NEAR_TOP), false)
// The remaining range must exceed the near-top zone.
assert.equal(canCollapseHeader(180, 100, NEAR_TOP), false)
assert.equal(canCollapseHeader(181, 100, NEAR_TOP), true)
// A long feed hides normally.
assert.equal(canCollapseHeader(2000, 100, NEAR_TOP), true)
console.log('header-collapse ok')
