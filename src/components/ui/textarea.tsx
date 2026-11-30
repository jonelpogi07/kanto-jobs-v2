import * as React from "react"
import { cn } from "@/lib/utils"

function Textarea({ className, maxLength, onChange, value, defaultValue, ...props }: React.ComponentProps<"textarea">) {
  const [len, setLen] = React.useState<number>(
    typeof value === "string" ? value.length : typeof defaultValue === "string" ? defaultValue.length : 0
  )

  React.useEffect(() => {
    if (typeof value === "string") setLen(value.length)
  }, [value])

  const max = maxLength ?? 500

  return (
    <div className="relative w-full">
      <textarea
        data-slot="textarea"
        maxLength={max}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => {
          const v = e.target.value.slice(0, max)
          if (v !== e.target.value) e.target.value = v
          setLen(v.length)
          onChange?.(e)
        }}
        className={cn(
          "flex field-sizing-content min-h-16 w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
          className
        )}
        {...props}
      />
      <span className="pointer-events-none absolute bottom-1 right-2 text-xs text-muted-foreground">
        {len}/{max}
      </span>
    </div>
  )
}

export { Textarea }