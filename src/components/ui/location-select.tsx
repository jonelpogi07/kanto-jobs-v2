import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LOCATIONS } from '@/lib/locations'
import { cn } from '@/lib/utils'

type LocationSelectProps = {
  id?: string
  value: string
  onValueChange: (value: string) => void
  includeAll?: boolean
  allLabel?: string
  ariaLabel?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function LocationSelect({
  id,
  value,
  onValueChange,
  includeAll = false,
  allLabel = 'All locations',
  ariaLabel = 'Barangay / City',
  required = false,
  disabled = false,
  className,
}: LocationSelectProps) {
  const selectValue = includeAll && value === '' ? 'ALL' : value
  const selectedLocation = LOCATIONS.find((location) => `${location.barangay}|${location.city}` === value)
  const selectedLabel = includeAll && value === ''
    ? allLabel
    : selectedLocation
      ? `${selectedLocation.barangay}, ${selectedLocation.city}`
      : 'Select location'

  return (
    <Select
      value={selectValue}
      disabled={disabled}
      onValueChange={(nextValue) => onValueChange(includeAll && nextValue === 'ALL' ? '' : nextValue ?? '')}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        disabled={disabled}
        className={cn('h-11 w-full min-w-0 rounded-xl', className)}
      >
        <SelectValue className="min-w-0 truncate whitespace-nowrap">{selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent
        side="bottom"
        align="start"
        sideOffset={4}
        alignItemWithTrigger={false}
        className="max-h-60 overflow-y-auto rounded-2xl border border-border shadow-lg"
      >
        {includeAll ? <SelectItem value="ALL">{allLabel}</SelectItem> : null}
        {LOCATIONS.map((location) => {
          const locationKey = `${location.barangay}|${location.city}`
          return (
            <SelectItem key={locationKey} value={locationKey}>
              {`${location.barangay}, ${location.city}`}
            </SelectItem>
          )
        })}
      </SelectContent>
    </Select>
  )
}
