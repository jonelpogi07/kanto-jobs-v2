import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPastDue } from '../src/lib/gig-time.ts'

const now = new Date('2026-12-10T10:00:00+08:00')

test('a scheduled gig whose time has passed is past due', () => {
  assert.equal(isPastDue({ timing: 'SCHEDULED', scheduledAt: '2026-12-10T09:59:00' }, now), true)
})

test('future, unscheduled and unset times are not past due', () => {
  assert.equal(isPastDue({ timing: 'SCHEDULED', scheduledAt: '2026-12-11T09:00:00' }, now), false)
  assert.equal(isPastDue({ timing: 'SCHEDULED', scheduledAt: null }, now), false)
  assert.equal(isPastDue({ timing: 'URGENT', scheduledAt: '2026-12-09T09:00:00' }, now), false)
})
