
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
            "cn-toast group/toast pointer-events-auto rounded-2xl border shadow-lg px-4 py-3 flex items-center justify-between gap-3",
          title: "text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100",
          description: "mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400",
          icon: "mt-0.5 size-5 shrink-0",
          closeButton: "h-8 w-8 rounded-xl bg-transparent text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors",
          actionButton: "h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground",
          cancelButton: "h-8 rounded-lg bg-muted px-3 text-xs font-semibold text-foreground",
          success:
            "bg-orange-50/95 dark:bg-zinc-900/95 border-orange-200/80 dark:border-orange-500/30 text-zinc-900 dark:text-zinc-100 [&>svg]:text-orange-600 dark:[&>svg]:text-orange-400",
          error:
            "bg-white/95 dark:bg-zinc-900/95 border-red-200 dark:border-red-500/30 text-zinc-900 dark:text-zinc-100 [&>svg]:text-red-600 dark:[&>svg]:text-red-400",
          warning:
            "bg-white/95 dark:bg-zinc-900/95 border-amber-200/80 dark:border-amber-500/30 text-zinc-900 dark:text-zinc-100 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400",
          info:
            "bg-white/95 dark:bg-zinc-900/95 border-sky-200/80 dark:border-sky-500/30 text-zinc-900 dark:text-zinc-100 [&>svg]:text-sky-600 dark:[&>svg]:text-sky-400",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
