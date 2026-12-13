import { test } from 'node:test'
import assert from 'node:assert/strict'
import { presetToDayRange } from '../src/lib/date-range-presets.ts'

// 2026-01-01 00:30 in Manila is still 2025-12-31 in UTC: the Manila day must win.
const now = new Date('2026-01-01T00:30:00+08:00')
const wed = new Date('2026-12-16T09:00:00+08:00') // Wednesday

test('presets resolve against the Manila day, not UTC', () => {
  assert.deepEqual(presetToDayRange('TODAY', {}, now), { from: '2026-01-01', to: '2026-01-01' })
  assert.deepEqual(presetToDayRange('YESTERDAY', {}, now), { from: '2025-12-31', to: '2025-12-31' })
  assert.deepEqual(presetToDayRange('THIS_YEAR', {}, now), { from: '2026-01-01', to: '2026-01-01' })
})

test('rolling, week, month and year ranges', () => {
  assert.deepEqual(presetToDayRange('ALL_TIME', {}, wed), {})
  assert.deepEqual(presetToDayRange('THIS_WEEK', {}, wed), { from: '2026-12-14', to: '2026-12-16' })
  assert.deepEqual(presetToDayRange('LAST_7_DAYS', {}, wed), { from: '2026-12-10', to: '2026-12-16' })
  assert.deepEqual(presetToDayRange('LAST_30_DAYS', {}, wed), { from: '2026-11-17', to: '2026-12-16' })
  assert.deepEqual(presetToDayRange('THIS_MONTH', {}, wed), { from: '2026-12-01', to: '2026-12-16' })
  assert.deepEqual(presetToDayRange('LAST_MONTH', {}, wed), { from: '2026-11-01', to: '2026-11-30' })
  assert.deepEqual(presetToDayRange('THIS_YEAR', {}, wed), { from: '2026-01-01', to: '2026-12-16' })
})

test('week starts Monday even on a Sunday; last month crosses the year and leap February', () => {
  assert.deepEqual(presetToDayRange('THIS_WEEK', {}, new Date('2026-12-20T10:00:00+08:00')), { from: '2026-12-14', to: '2026-12-20' })
  assert.deepEqual(presetToDayRange('LAST_MONTH', {}, now), { from: '2025-12-01', to: '2025-12-31' })
  assert.deepEqual(presetToDayRange('LAST_MONTH', {}, new Date('2028-03-05T10:00:00+08:00')), { from: '2028-02-01', to: '2028-02-29' })
})

test('custom keeps what was picked; a single day stays a single day', () => {
  assert.deepEqual(presetToDayRange('CUSTOM_DATE', { startDate: '2026-12-05', endDate: '2026-12-05' }, wed), { from: '2026-12-05', to: '2026-12-05' })
  assert.deepEqual(presetToDayRange('CUSTOM_DATE', { startDate: '', endDate: '2026-12-05' }, wed), { from: undefined, to: '2026-12-05' })
})
