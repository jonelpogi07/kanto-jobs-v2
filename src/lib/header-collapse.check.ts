// Self-check for header-collapse.ts. Run: node src/lib/header-collapse.check.ts
import assert from 'node:assert/strict'
import { canCollapseHeader } from './header-collapse.ts'

const NEAR_TOP = 80
const HIDE = 130
// A feed with two or three cards: the header stays so the list can't spring.
assert.equal(canCollapseHeader(60, HIDE, NEAR_TOP), false)
assert.equal(canCollapseHeader(300, HIDE, NEAR_TOP), false)
assert.equal(canCollapseHeader(HIDE + NEAR_TOP * 3, HIDE, NEAR_TOP), false)
// Enough room beyond the reveal zone: hide as normal.
assert.equal(canCollapseHeader(HIDE + NEAR_TOP * 3 + 1, HIDE, NEAR_TOP), true)
assert.equal(canCollapseHeader(2000, HIDE, NEAR_TOP), true)
console.log('header-collapse ok')
