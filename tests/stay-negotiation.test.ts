import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stayAwaitingMe } from '../src/lib/stay-negotiation.ts'

test('owner owes a reply to fresh and guest-countered requests only', () => {
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: null }, 'owner'), true)
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: 'GUEST' }, 'owner'), true)
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: 'OWNER' }, 'owner'), false)
})

test('guest owes a reply only to an owner counter', () => {
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: 'OWNER' }, 'guest'), true)
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: null }, 'guest'), false)
  assert.equal(stayAwaitingMe({ status: 'PENDING', counterParty: 'GUEST' }, 'guest'), false)
})

test('nothing is awaited once the stay is no longer pending', () => {
  assert.equal(stayAwaitingMe({ status: 'CONFIRMED', counterParty: null }, 'owner'), false)
})
