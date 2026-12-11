import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** A labelled landmark box; optional ones say so in the label. */
export function LandmarkInput({
  id,
  label,
  value,
  onChange,
  required = false,
  disabled,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{required ? label : `${label} (optional)`}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={255}
        placeholder="e.g. Tapat ng sari-sari store, green gate"
        className="h-11 bg-card"
        required={required}
        disabled={disabled}
      />
    </div>
  )
}
