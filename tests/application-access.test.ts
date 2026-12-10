import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canChat, contactShared } from '../src/lib/application-access.ts'

const ALL = ['INVITED', 'PENDING', 'SCREENING', 'OFFERED', 'ACCEPTED', 'REJECTED', 'CANCELLED'] as const

test('chat is open while screening, while an offer waits, and after accepting', () => {
  for (const s of ALL) {
    assert.equal(canChat(s), s === 'SCREENING' || s === 'OFFERED' || s === 'ACCEPTED', s)
  }
  assert.equal(canChat(undefined), false)
  assert.equal(canChat(null), false)
})

test('contact numbers and the exact place wait for both sides to accept', () => {
  for (const s of ALL) assert.equal(contactShared(s), s === 'ACCEPTED', s)
  assert.equal(contactShared(undefined), false)
})
