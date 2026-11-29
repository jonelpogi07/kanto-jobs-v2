import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MANILA_UTC_OFFSET_MS } from '@/lib/date-time'
import { cn } from '@/lib/utils'

export type AdminDatePreset =
  | 'ALL_TIME'
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'LAST_7_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'CUSTOM_DATE'

export type AdminDateRangeValue = {
  preset: AdminDatePreset
  startDate: string
  endDate: string
}

export const DEFAULT_ADMIN_DATE_RANGE: AdminDateRangeValue = {
  preset: 'ALL_TIME',
  startDate: '',
  endDate: '',
}

const DATE_PRESET_LABELS: Record<AdminDatePreset, string> = {
  ALL_TIME: 'All time',
  TODAY: 'Today',
  YESTERDAY: 'Yesterday',
  THIS_WEEK: 'This week',
  LAST_7_DAYS: 'Last 7 days',
  THIS_MONTH: 'This month',
  LAST_MONTH: 'Last month',
  CUSTOM_DATE: 'Custom date',
}

// The API accepts timezone-naive timestamps, so date bounds use Manila wall time explicitly.
function manilaWallTime(date: Date) {
  return new Date(date.getTime() + MANILA_UTC_OFFSET_MS)
}

function startOfDay(date: Date) {
  const manilaDate = manilaWallTime(date)
  return new Date(Date.UTC(
    manilaDate.getUTCFullYear(),
    manilaDate.getUTCMonth(),
    manilaDate.getUTCDate(),
  ) - MANILA_UTC_OFFSET_MS)
}

function addDays(date: Date, days: number) {
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result
}

function localDateTime(date: Date) {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0')
  const manilaDate = manilaWallTime(date)
  return `${manilaDate.getUTCFullYear()}-${pad(manilaDate.getUTCMonth() + 1)}-${pad(manilaDate.getUTCDate())}T${pad(manilaDate.getUTCHours())}:${pad(manilaDate.getUTCMinutes())}:${pad(manilaDate.getUTCSeconds())}.${pad(manilaDate.getUTCMilliseconds(), 3)}`
}

function parseLocalDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  const manilaDate = new Date(Date.UTC(year, month - 1, day))
  return manilaDate.getUTCFullYear() === year
    && manilaDate.getUTCMonth() === month - 1
    && manilaDate.getUTCDate() === day
    ? new Date(manilaDate.getTime() - MANILA_UTC_OFFSET_MS)
    : null
}

export function getAdminDateRangeBounds(value: AdminDateRangeValue, now = new Date()) {
  let start: Date | null = null
  let end: Date | null = null
  const today = startOfDay(now)

  switch (value.preset) {
    case 'ALL_TIME':
      break
    case 'TODAY':
      start = today
      end = addDays(today, 1)
      break
    case 'YESTERDAY':
      start = addDays(today, -1)
      end = today
      break
    case 'THIS_WEEK': {
      const weekday = manilaWallTime(today).getUTCDay() || 7
      start = addDays(today, 1 - weekday)
      end = new Date(now.getTime() + 1)
      break
    }
    case 'LAST_7_DAYS':
      start = addDays(today, -6)
      end = new Date(now.getTime() + 1)
      break
    case 'THIS_MONTH': {
      const thisMonth = manilaWallTime(today)
      start = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth(), 1) - MANILA_UTC_OFFSET_MS)
      end = new Date(now.getTime() + 1)
      break
    }
    case 'LAST_MONTH': {
      const thisMonth = manilaWallTime(today)
      start = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - 1, 1) - MANILA_UTC_OFFSET_MS)
      end = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth(), 1) - MANILA_UTC_OFFSET_MS)
      break
    }
    case 'CUSTOM_DATE':
      start = value.startDate ? parseLocalDate(value.startDate) : null
      end = value.endDate ? parseLocalDate(value.endDate) : null
      if (end) end = addDays(end, 1)
      break
  }

  return {
    startDate: start ? localDateTime(start) : undefined,
    endDate: end ? localDateTime(end) : undefined,
  }
}

export function describeAdminDateRange(value: AdminDateRangeValue) {
  if (value.preset !== 'CUSTOM_DATE') return DATE_PRESET_LABELS[value.preset]
  return `Custom date: ${value.startDate || 'any start'} – ${value.endDate || 'any end'}`
}

export function AdminDateRangeFilter({
  value,
  onChange,
  className,
}: {
  value: AdminDateRangeValue
  onChange: (value: AdminDateRangeValue) => void
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const fromId = `${id}-from`
  const toId = `${id}-to`

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <Select
        value={value.preset}
        onValueChange={(preset) => onChange({ ...value, preset: (preset as AdminDatePreset) ?? 'ALL_TIME' })}
      >
        <SelectTrigger
          className={cn(
            'h-10 w-full min-w-0 rounded-2xl px-3',
            value.preset !== 'ALL_TIME' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
          )}
        >
          <SelectValue className="min-w-0 truncate whitespace-nowrap">
            {DATE_PRESET_LABELS[value.preset]}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(DATE_PRESET_LABELS) as AdminDatePreset[]).map((preset) => (
            <SelectItem key={preset} value={preset}>
              {DATE_PRESET_LABELS[preset]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value.preset === 'CUSTOM_DATE' ? (
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <Label htmlFor={fromId} className="text-[11px] text-muted-foreground">From</Label>
            <Input
              id={fromId}
              type="date"
              value={value.startDate}
              max={value.endDate || undefined}
              onChange={(event) => {
                const startDate = event.target.value
                onChange({
                  ...value,
                  startDate,
                  endDate: value.endDate && startDate > value.endDate ? '' : value.endDate,
                })
              }}
              className="h-9 w-full min-w-0 rounded-xl bg-card"
              aria-label="From date"
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <Label htmlFor={toId} className="text-[11px] text-muted-foreground">To</Label>
            <Input
              id={toId}
              type="date"
              value={value.endDate}
              min={value.startDate || undefined}
              onChange={(event) => onChange({ ...value, endDate: event.target.value })}
              className="h-9 w-full min-w-0 rounded-xl bg-card"
              aria-label="To date"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
