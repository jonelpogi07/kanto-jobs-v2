import * as React from "react"
import { cn } from "@/lib/utils"

type TextareaProps = React.ComponentProps<"textarea"> & {
  showCount?: boolean
}

function Textarea({ className, onChange, value, defaultValue, showCount = true, ...props }: TextareaProps) {
  const [len, setLen] = React.useState<number>(
    typeof value === "string" ? value.length : typeof defaultValue === "string" ? defaultValue.length : 0
  )

  React.useEffect(() => {
    if (typeof value === "string") setLen(value.length)
  }, [value])

  return (
    <div className="relative w-full">
      <textarea
        data-slot="textarea"
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => {
          const v = e.target.value.slice(0, 500)
          if (v !== e.target.value) e.target.value = v
          setLen(v.length)
          onChange?.(e)
        }}
        className={cn(
          "flex field-sizing-content min-h-16 w-full resize-none rounded-lg border border-input bg-background px-3 py-2.5 pb-7 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-background dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
          className,
          "rounded-lg border-input bg-background dark:bg-background"
        )}
        {...props}
        maxLength={500}
      />
      {showCount ? (
        <span className="pointer-events-none absolute bottom-1 right-2 text-xs text-muted-foreground">
          {len}/500
        </span>
      ) : null}
    </div>
  )
}

export { Textarea }