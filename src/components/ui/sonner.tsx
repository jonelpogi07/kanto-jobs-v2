
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useTheme } from "@/context/ThemeContext"

const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()
  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group"
      position="top-center"
      closeButton
      gap={10}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        duration: 3800,
        classNames: {
          toast:
            "cn-toast group/toast pointer-events-auto rounded-2xl border shadow-float px-4 py-3 flex items-center justify-between gap-3",
          title: "text-sm font-bold tracking-tight text-foreground",
          description: "mt-0.5 text-xs leading-relaxed text-muted-foreground",
          icon: "mt-0.5 size-5 shrink-0",
          closeButton: "h-8 w-8 rounded-xl bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground transition-colors",
          actionButton: "h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground",
          cancelButton: "h-8 rounded-lg bg-muted px-3 text-xs font-semibold text-foreground",
          success:
            "bg-card/95 border-success/30 text-card-foreground [&>svg]:text-success-ink",
          error:
            "bg-card/95 border-destructive/30 text-card-foreground [&>svg]:text-destructive",
          warning:
            "bg-card/95 border-warning-border text-card-foreground [&>svg]:text-warning",
          info:
            "bg-card/95 border-info-border text-card-foreground [&>svg]:text-info-ink",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
