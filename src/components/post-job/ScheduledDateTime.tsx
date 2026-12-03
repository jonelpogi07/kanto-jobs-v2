import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { getManilaDateTimeParts } from '@/lib/date-time'

interface ScheduledDateTimeProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  'aria-invalid'?: boolean
  error?: string | null
  id?: string
  restrictPastDates?: boolean
}

export function ScheduledDateTime({
  value,
  onChange,
  disabled,
  'aria-invalid': ariaInvalid,
  error,
  id = 'scheduledAt',
  restrictPastDates = true,
}: ScheduledDateTimeProps) {
  const dateValue = value ? value.split('T')[0] : ''
  const timeValue = value ? value.split('T')[1] : ''
  const nowManila = new Date()
  const manilaParts = getManilaDateTimeParts(nowManila)
  const pad = (n: number) => String(n).padStart(2, '0')
  const [valueHour, valueMinute] = timeValue.split(':')
  const hour = valueHour || (restrictPastDates ? pad(manilaParts.hour) : '12')
  const minute = valueMinute || (restrictPastDates ? pad(manilaParts.minute) : '00')

  // Get current Manila time for min date/time validation
  const todayDate = `${manilaParts.year}-${pad(manilaParts.month)}-${pad(manilaParts.day)}`
  const minDate = restrictPastDates ? todayDate : undefined
  const minHour = manilaParts.hour
  const minMinute = manilaParts.minute

  function handleDateChange(newDate: string) {
    const newValue = newDate ? `${newDate}T${hour}:${minute}` : ''
    onChange(newValue)
  }

  function handleHourChange(hour: string | null) {
    if (hour === null) return
    const newValue = dateValue ? `${dateValue}T${hour}:${minute}` : ''
    onChange(newValue)
  }

  function handleMinuteChange(minute: string | null) {
    if (minute === null) return
    const newValue = dateValue ? `${dateValue}T${hour}:${minute}` : ''
    onChange(newValue)
  }

  // Determine if selected date is today (to enforce min hour/minute)
  const isToday = restrictPastDates && dateValue === todayDate

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-sm font-medium">
        Date and time
      </Label>
      <div className="grid min-w-0 grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={`${id}-date`} className="text-[11px] text-muted-foreground">
            Date
          </Label>
          <DatePicker
            id={`${id}-date`}
            value={dateValue}
            min={minDate}
            onChange={handleDateChange}
            disabled={disabled}
            className="w-full min-w-0 rounded-xl bg-card"
            aria-invalid={ariaInvalid}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={`${id}-hour`} className="text-[11px] text-muted-foreground">
            Hour
          </Label>
          <Select
            value={hour}
            onValueChange={handleHourChange}
            disabled={disabled}
          >
            <SelectTrigger
              id={`${id}-hour`}
              className={cn(
                'h-9 min-w-0 gap-1 rounded-2xl px-2 text-sm',
                'border-border bg-card',
              )}
              aria-label="Hour"
            >
              <SelectValue className="min-w-0 truncate" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map((h) => {
                const hour24 = Number(h)
                const labelHour = String(hour24 % 12 || 12).padStart(2, '0')
                const isMinHour = isToday && hour24 < minHour
                return (
                  <SelectItem
                    key={h}
                    value={h}
                    disabled={isMinHour}
                    className={isMinHour ? 'text-muted-foreground/50' : undefined}
                  >
                    {labelHour} {hour24 < 12 ? 'AM' : 'PM'}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={`${id}-minute`} className="text-[11px] text-muted-foreground">
            Minute
          </Label>
          <Select
            value={minute}
            onValueChange={handleMinuteChange}
            disabled={disabled}
          >
            <SelectTrigger
              id={`${id}-minute`}
              className={cn(
                'h-9 min-w-0 gap-1 rounded-2xl px-2 text-sm',
                'border-border bg-card',
              )}
              aria-label="Minute"
            >
              <SelectValue className="min-w-0 truncate" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0')).map((m) => {
                const minuteNum = Number(m)
                const isMinMinute = isToday && hour === String(minHour).padStart(2, '0') && minuteNum < minMinute
                return (
                  <SelectItem
                    key={m}
                    value={m}
                    disabled={isMinMinute}
                    className={isMinMinute ? 'text-muted-foreground/50' : undefined}
                  >
                    {m}
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}