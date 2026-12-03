import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface StepperInputProps {
  value: string
  onChange: (value: string) => void
  min?: number
  max?: number
  step?: number
  label?: string
  id?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

export function StepperInput({
  value,
  onChange,
  min = 0,
  max = 1440,
  step = 5,
  label,
  id,
  required = false,
  disabled = false,
  className,
}: StepperInputProps) {
  const numValue = Math.max(min, Math.min(max, parseInt(value) || min))
  const clampedValue = String(numValue)

  const decrement = () => {
    const newVal = Math.max(min, numValue - step)
    onChange(String(newVal))
  }

  const increment = () => {
    const newVal = Math.min(max, numValue + step)
    onChange(String(newVal))
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputVal = e.target.value
    if (inputVal === '' || /^\d*$/.test(inputVal)) {
      const num = inputVal === '' ? min : parseInt(inputVal)
      if (!isNaN(num)) {
        onChange(String(Math.max(min, Math.min(max, num))))
      }
    }
  }

  const handleBlur = () => {
    const num = parseInt(clampedValue) || min
    onChange(String(Math.max(min, Math.min(max, num))))
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <div className="flex items-center gap-0 rounded-2xl border border-border bg-background overflow-hidden" role="group" aria-label={label}>
        <button
          type="button"
          onClick={decrement}
          disabled={disabled || numValue <= min}
          className="flex h-11 min-w-[44px] items-center justify-center px-3 text-sm font-medium text-foreground hover:bg-muted/50 active:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={`Decrease ${label || 'value'}`}
        >
          <span className="text-xl leading-none">−</span>
        </button>
        <div className="flex-1 border-x border-border">
          <input
            id={id}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={clampedValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            disabled={disabled}
            required={required}
            className="h-11 w-full bg-transparent px-3 text-center text-sm font-medium outline-none placeholder:text-muted-foreground"
            placeholder={String(min)}
            aria-label={label}
          />
        </div>
        <button
          type="button"
          onClick={increment}
          disabled={disabled || numValue >= max}
          className="flex h-11 min-w-[44px] items-center justify-center px-3 text-sm font-medium text-foreground hover:bg-muted/50 active:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label={`Increase ${label || 'value'}`}
        >
          <span className="text-xl leading-none">+</span>
        </button>
      </div>
    </div>
  )
}