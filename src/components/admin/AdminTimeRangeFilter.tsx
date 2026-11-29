import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MANILA_TIME_ZONE, parseManilaDateTime } from '@/lib/date-time'
import { cn } from '@/lib/utils'

export type AdminTimePreset = 'ALL_DAY' | 'AM_HALF' | 'PM_HALF' | 'CUSTOM_TIME'

export type AdminTimeRangeValue = {
  preset: AdminTimePreset
  startTime: string
  endTime: string
}

export type AdminTimeRangeBounds = {
  timeStartSeconds?: number
  timeEndSeconds?: number
  timeEndInclusive?: boolean
}

export const DEFAULT_ADMIN_TIME_RANGE: AdminTimeRangeValue = {
  preset: 'ALL_DAY',
  startTime: '',
  endTime: '',
}

const TIME_PRESET_LABELS: Record<AdminTimePreset, string> = {
  ALL_DAY: 'All day',
  AM_HALF: '12:00 AM – 12:00 PM',
  PM_HALF: '12:00 PM – 11:59 PM',
  CUSTOM_TIME: 'Custom time',
}

const manilaTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: MANILA_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

type TimePart = 'hour' | 'minute'

export function describeAdminTimeRange(value: AdminTimeRangeValue) {
  if (value.preset !== 'CUSTOM_TIME') return TIME_PRESET_LABELS[value.preset]

  const formatTime = (time: string) => {
    const [hourText, minute] = time.split(':')
    const hour = Number(hourText)
    if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !minute) return ''
    return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
  }

  return `Custom time: ${formatTime(value.startTime) || 'any start'} – ${formatTime(value.endTime) || 'any end'}`
}

function getTimeWindow(value: AdminTimeRangeValue) {
  switch (value.preset) {
    case 'ALL_DAY':
      return null
    case 'AM_HALF':
      return { startSeconds: 0, endSeconds: 12 * 60 * 60, endInclusive: true }
    case 'PM_HALF':
      return { startSeconds: 12 * 60 * 60, endSeconds: 24 * 60 * 60, endInclusive: false }
    case 'CUSTOM_TIME': {
      const toSeconds = (time: string) => {
        const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
        return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 : null
      }
      const startSeconds = value.startTime ? toSeconds(value.startTime) : null
      const endMinute = value.endTime ? toSeconds(value.endTime) : null
      return {
        startSeconds,
        endSeconds: endMinute === null ? null : endMinute + 60,
        endInclusive: false,
      }
    }
  }
}

export function getAdminTimeRangeBounds(value: AdminTimeRangeValue): AdminTimeRangeBounds {
  const window = getTimeWindow(value)
  if (!window) return {}

  return {
    timeStartSeconds: window.startSeconds ?? undefined,
    timeEndSeconds: window.endSeconds ?? undefined,
    timeEndInclusive: window.endInclusive,
  }
}

function secondsSinceMidnightInManila(value: string | null | undefined) {
  if (!value) return null
  const date = parseManilaDateTime(value)
  if (!date) return null
  const parts = manilaTimeFormatter.formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value
  const hour = Number(part('hour'))
  const minute = Number(part('minute'))
  const second = Number(part('second'))
  if (![hour, minute, second].every(Number.isFinite)) return null
  return hour * 3600 + minute * 60 + second
}

export function filterAdminRecordsByTime<T>(
  records: T[],
  timeRange: AdminTimeRangeValue,
  getTimestamp: (record: T) => string | null | undefined,
) {
  const window = getTimeWindow(timeRange)
  if (!window) return records

  return records.filter((record) => {
    const seconds = secondsSinceMidnightInManila(getTimestamp(record))
    if (seconds === null) return false
    return (window.startSeconds === null || seconds >= window.startSeconds)
      && (window.endSeconds === null || (window.endInclusive ? seconds <= window.endSeconds : seconds < window.endSeconds))
  })
}

export function AdminTimeRangeFilter({
  value,
  onChange,
  className,
}: {
  value: AdminTimeRangeValue
  onChange: (value: AdminTimeRangeValue) => void
  className?: string
}) {
  const id = useId().replace(/:/g, '')

  function updateTimePart(field: 'startTime' | 'endTime', part: TimePart, partValue: string) {
    const currentTime = value[field] || (field === 'startTime' ? '00:00' : '23:59')
    const [hour = '00', minute = '00'] = currentTime.split(':')
    const nextTime = part === 'hour' ? `${partValue}:${minute}` : `${hour}:${partValue}`
    if (field === 'startTime') {
      onChange({
        ...value,
        startTime: nextTime,
        endTime: value.endTime && nextTime > value.endTime ? '' : value.endTime,
      })
    } else {
      onChange({
        ...value,
        startTime: value.startTime && nextTime < value.startTime ? '' : value.startTime,
        endTime: nextTime,
      })
    }
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <Label htmlFor={`${id}-preset`} className="text-xs font-medium text-muted-foreground">Time of day</Label>
      <Select
        value={value.preset}
        onValueChange={(preset) => {
          const nextPreset = (preset as AdminTimePreset) ?? 'ALL_DAY'
          if (nextPreset === 'CUSTOM_TIME') {
            onChange({
              ...value,
              preset: nextPreset,
              startTime: value.startTime || '00:00',
              endTime: value.endTime || '23:59',
            })
            return
          }

          onChange({ preset: nextPreset, startTime: '', endTime: '' })
        }}
      >
        <SelectTrigger
          id={`${id}-preset`}
          className={cn(
            'h-10 w-full min-w-0 rounded-2xl px-3',
            value.preset !== 'ALL_DAY' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
          )}
        >
          <SelectValue className="min-w-0 truncate whitespace-nowrap">
            {TIME_PRESET_LABELS[value.preset]}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(TIME_PRESET_LABELS) as AdminTimePreset[]).map((preset) => (
            <SelectItem key={preset} value={preset}>
              {TIME_PRESET_LABELS[preset]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value.preset === 'CUSTOM_TIME' ? (
        <div className="grid min-w-0 grid-cols-2 gap-2.5">
          {([
            ['startTime', 'Start time'],
            ['endTime', 'End time'],
          ] as const).map(([field, label]) => {
            const currentTime = value[field] || (field === 'startTime' ? '00:00' : '23:59')
            const [hour = '00', minute = '00'] = currentTime.split(':')
            const active = Boolean(value[field])
            return (
              <div key={field} className="flex min-w-0 flex-col gap-1">
                <Label className="text-[11px] text-muted-foreground">{label}</Label>
                <div className="grid min-w-0 grid-cols-2 gap-1">
                  <Select
                    value={hour}
                    onValueChange={(hour) => updateTimePart(field, 'hour', hour ?? '00')}
                  >
                    <SelectTrigger
                      className={cn(
                        'h-9 min-w-0 gap-1 rounded-2xl px-1 text-[11px]',
                        active && 'border-primary/40 bg-primary/5',
                      )}
                      aria-label={`${label} hour`}
                    >
                      <SelectValue className="min-w-0 truncate" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')).map((hour) => {
                        const hour24 = Number(hour)
                        const labelHour = String(hour24 % 12 || 12).padStart(2, '0')
                        return (
                          <SelectItem key={hour} value={hour}>
                            {labelHour} {hour24 < 12 ? 'AM' : 'PM'}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                  <Select
                    value={minute}
                    onValueChange={(nextMinute) => updateTimePart(field, 'minute', nextMinute ?? minute)}
                  >
                    <SelectTrigger
                      className={cn(
                        'h-9 min-w-0 gap-1 rounded-2xl px-1 text-[11px]',
                        active && 'border-primary/40 bg-primary/5',
                      )}
                      aria-label={`${label} minute`}
                    >
                      <SelectValue className="min-w-0 truncate">{minute}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 60 }, (_, minute) => String(minute).padStart(2, '0')).map((minute) => (
                        <SelectItem key={minute} value={minute}>{minute}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
