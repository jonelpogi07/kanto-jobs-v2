export const MANILA_TIME_ZONE = 'Asia/Manila'
export const MANILA_UTC_OFFSET_MS = 8 * 60 * 60 * 1000

const LOCAL_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?)?$/

const manilaPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: MANILA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export type ManilaDateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  millisecond: number
}

// API LocalDateTime values are Manila wall time; values with offsets are absolute instants.
export function parseManilaDateTime(value: string | Date | null | undefined): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime())
  }
  if (!value) return null

  const local = LOCAL_DATE_TIME_PATTERN.exec(value)
  if (local) {
    const year = Number(local[1])
    const month = Number(local[2])
    const day = Number(local[3])
    const hour = Number(local[4] ?? 0)
    const minute = Number(local[5] ?? 0)
    const second = Number(local[6] ?? 0)
    const millisecond = Number((local[7] ?? '').slice(0, 3).padEnd(3, '0') || 0)
    const wallTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond))

    if (
      wallTime.getUTCFullYear() !== year
      || wallTime.getUTCMonth() !== month - 1
      || wallTime.getUTCDate() !== day
      || hour > 23
      || minute > 59
      || second > 59
    ) {
      return null
    }

    return new Date(wallTime.getTime() - MANILA_UTC_OFFSET_MS)
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function getManilaDateTimeParts(date: Date): ManilaDateTimeParts {
  const parts = manilaPartsFormatter.formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value)

  return {
    year: part('year'),
    month: part('month'),
    day: part('day'),
    hour: part('hour'),
    minute: part('minute'),
    second: part('second'),
    millisecond: date.getUTCMilliseconds(),
  }
}

export function manilaDateKey(value: string | Date | null | undefined): string | null {
  const date = parseManilaDateTime(value)
  if (!date) return null
  const parts = getManilaDateTimeParts(date)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`
}

export function formatManilaDateTime(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions,
) {
  const date = parseManilaDateTime(value)
  return date
    ? new Intl.DateTimeFormat('en-PH', { ...options, timeZone: MANILA_TIME_ZONE }).format(date)
    : ''
}

export function toManilaDateTimeInput(value: string | Date | null | undefined) {
  const date = parseManilaDateTime(value)
  if (!date) return ''
  const parts = getManilaDateTimeParts(date)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`
}

export function manilaDateTimeInputToApi(value: string) {
  const date = parseManilaDateTime(value)
  if (!date) return null
  const parts = getManilaDateTimeParts(date)
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:00`
}
