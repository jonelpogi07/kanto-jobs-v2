import { useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getManilaDateTimeParts } from '@/lib/date-time'
import { cn } from '@/lib/utils'

interface DatePickerProps {
  value: string
  onChange: (value: string) => void
  id?: string
  min?: string
  max?: string
  disabled?: boolean
  placeholder?: string
  className?: string
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

function parseDateKey(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

function toDateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function getTodayKey() {
  const { year, month, day } = getManilaDateTimeParts(new Date())
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function formatDate(value: string) {
  const date = parseDateKey(value)
  return date
    ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
    : ''
}

export function DatePicker({
  value,
  onChange,
  id,
  min,
  max,
  disabled = false,
  placeholder = 'Select date',
  className,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: DatePickerProps) {
  const todayKey = getTodayKey()
  const [open, setOpen] = useState(false)
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = parseDateKey(value) ?? parseDateKey(todayKey) ?? new Date()
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
  })

  const year = visibleMonth.getFullYear()
  const month = visibleMonth.getMonth()
  const firstWeekday = new Date(year, month, 1).getDay()
  const calendarDays = Array.from({ length: 42 }, (_, index) => (
    new Date(year, month, index - firstWeekday + 1)
  ))
  const selectedDate = parseDateKey(value)
  const selectedYear = selectedDate?.getFullYear()
  const minimumYear = Math.min(new Date().getFullYear() - 100, parseDateKey(min ?? '')?.getFullYear() ?? Infinity, selectedYear ?? Infinity)
  const maximumYear = Math.max(new Date().getFullYear() + 50, parseDateKey(max ?? '')?.getFullYear() ?? -Infinity, selectedYear ?? -Infinity)
  const years = Array.from({ length: maximumYear - minimumYear + 1 }, (_, index) => minimumYear + index)
  const canChooseToday = (!min || todayKey >= min) && (!max || todayKey <= max)

  function setOpenAndMonth(nextOpen: boolean) {
    if (nextOpen) {
      const currentDate = parseDateKey(value) ?? parseDateKey(todayKey) ?? new Date()
      setVisibleMonth(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1))
    }
    setOpen(nextOpen)
  }

  function selectDate(date: Date) {
    const dateKey = toDateKey(date)
    if ((min && dateKey < min) || (max && dateKey > max)) return
    onChange(dateKey)
    setOpen(false)
  }

  function isDateDisabled(dateKey: string) {
    return disabled || Boolean((min && dateKey < min) || (max && dateKey > max))
  }

  const weekdayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

  return (
    <Dialog open={open} onOpenChange={setOpenAndMonth}>
      <div className="relative w-full">
        <button
          id={id}
          type="button"
          aria-label={ariaLabel ?? (value ? `Change date, ${formatDate(value)}` : placeholder)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          disabled={disabled}
          onClick={() => setOpenAndMonth(true)}
          className={cn(
            'flex min-h-10 w-full items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-left text-sm text-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15',
            value ? 'pr-10' : 'pr-3',
            className,
          )}
        >
          <Calendar className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className={cn('min-w-0 flex-1 truncate', !value && 'text-muted-foreground')}>
            {formatDate(value) || placeholder}
          </span>
        </button>
        {value ? (
          <button
            type="button"
            aria-label="Clear selected date"
            disabled={disabled}
            onClick={() => onChange('')}
            className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <DialogContent className="max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-1rem)] gap-3 overflow-y-auto p-4 sm:max-w-sm">
        <DialogHeader className="pr-10">
          <DialogTitle>Choose a date</DialogTitle>
          <DialogDescription>Select a date or use one of the quick actions below.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Previous month"
            className="size-9 shrink-0 rounded-xl"
            onClick={() => setVisibleMonth(new Date(year, month - 1, 1))}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <Select
            value={String(month)}
            onValueChange={(nextMonth) => {
              if (nextMonth !== null) setVisibleMonth(new Date(year, Number(nextMonth), 1))
            }}
          >
            <SelectTrigger aria-label="Month" className="h-9 min-w-0 flex-1 rounded-xl px-2">
              <SelectValue>{visibleMonth.toLocaleDateString('en-US', { month: 'long' })}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, index) => (
                <SelectItem key={index} value={String(index)}>
                  {new Date(2020, index, 1).toLocaleDateString('en-US', { month: 'long' })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(year)}
            onValueChange={(nextYear) => {
              if (nextYear !== null) setVisibleMonth(new Date(Number(nextYear), month, 1))
            }}
          >
            <SelectTrigger aria-label="Year" className="h-9 w-24 shrink-0 rounded-xl px-2">
              <SelectValue>{year}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {years.map((optionYear) => (
                <SelectItem key={optionYear} value={String(optionYear)}>
                  {optionYear}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Next month"
            className="size-9 shrink-0 rounded-xl"
            onClick={() => setVisibleMonth(new Date(year, month + 1, 1))}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div role="grid" aria-label={visibleMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}>
          <div role="row" className="grid grid-cols-7">
            {weekdayLabels.map((weekday) => (
              <div key={weekday} role="columnheader" className="flex h-8 items-center justify-center text-xs font-semibold text-muted-foreground">
                {weekday}
              </div>
            ))}
          </div>
          {Array.from({ length: 6 }, (_, weekIndex) => (
            <div key={weekIndex} role="row" className="grid grid-cols-7 gap-y-1">
              {calendarDays.slice(weekIndex * 7, weekIndex * 7 + 7).map((date) => {
                const dateKey = toDateKey(date)
                const isSelected = dateKey === value
                const isToday = dateKey === todayKey
                const isCurrentMonth = date.getMonth() === month
                return (
                  <div key={dateKey} role="gridcell" className="flex items-center justify-center">
                    <button
                      type="button"
                      aria-label={new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(date)}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      disabled={isDateDisabled(dateKey)}
                      onClick={() => selectDate(date)}
                      className={cn(
                        'relative flex size-9 items-center justify-center rounded-xl text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-30',
                        isSelected
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : 'text-foreground hover:bg-muted',
                        !isCurrentMonth && !isSelected && 'text-muted-foreground/60',
                        isToday && !isSelected && 'ring-1 ring-primary/40',
                      )}
                    >
                      {date.getDate()}
                      {isToday && !isSelected ? (
                        <span className="absolute bottom-1 size-1 rounded-full bg-primary" aria-hidden="true" />
                      ) : null}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-border pt-3">
          <Button type="button" variant="ghost" size="sm" onClick={() => {
            onChange('')
            setOpen(false)
          }}>
            Clear
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!canChooseToday || isDateDisabled(todayKey)} onClick={() => selectDate(parseDateKey(todayKey) ?? new Date())}>
            Today
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
