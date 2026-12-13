import { manilaDateKey } from './date-time.ts'

export type DatePreset =
  | 'ALL_TIME'
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_YEAR'
  | 'CUSTOM_DATE'

export const DATE_PRESET_LABELS: Record<DatePreset, string> = {
  ALL_TIME: 'All time',
  TODAY: 'Today',
  YESTERDAY: 'Yesterday',
  THIS_WEEK: 'This week',
  LAST_7_DAYS: 'Last 7 days',
  LAST_30_DAYS: 'Last 30 days',
  THIS_MONTH: 'This month',
  LAST_MONTH: 'Last month',
  THIS_YEAR: 'This year',
  CUSTOM_DATE: 'Custom date',
}

/** Inclusive Manila calendar days as YYYY-MM-DD; an omitted side is open-ended. */
export type DayRange = { from?: string; to?: string }

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** Preset -> inclusive Manila-day range. The week starts on Monday, matching the admin filters. */
export function presetToDayRange(
  preset: DatePreset,
  custom: { startDate?: string; endDate?: string } = {},
  now: Date = new Date(),
): DayRange {
  const today = manilaDateKey(now)!
  const [y, m, d] = today.split('-').map(Number)
  const day = (offset: number) => iso(Date.UTC(y, m - 1, d + offset))
  switch (preset) {
    case 'ALL_TIME': return {}
    case 'TODAY': return { from: today, to: today }
    case 'YESTERDAY': return { from: day(-1), to: day(-1) }
    case 'THIS_WEEK': return { from: day(1 - (new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7)), to: today }
    case 'LAST_7_DAYS': return { from: day(-6), to: today }
    case 'LAST_30_DAYS': return { from: day(-29), to: today }
    case 'THIS_MONTH': return { from: iso(Date.UTC(y, m - 1, 1)), to: today }
    case 'LAST_MONTH': return { from: iso(Date.UTC(y, m - 2, 1)), to: iso(Date.UTC(y, m - 1, 0)) }
    case 'THIS_YEAR': return { from: iso(Date.UTC(y, 0, 1)), to: today }
    case 'CUSTOM_DATE': return { from: custom.startDate || undefined, to: custom.endDate || undefined }
  }
}
