import { Link } from 'react-router'
import { Inbox, Loader2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function Loading() {
  return (
    <div className="flex justify-center py-12" role="status">
      <Loader2 className="size-6 animate-spin text-[var(--accent-ink)]" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

export function Empty({
  title,
  body,
  cta,
  to,
  onClick,
}: {
  title: string
  body: string
  cta: string
  to?: string
  onClick?: () => void
}) {
  return (
    <div className="mx-4 mt-4 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <Inbox className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{body}</p>
      {onClick ? (
        <Button className="mt-2" onClick={onClick}>
          {cta}
        </Button>
      ) : to ? (
        <Link to={to} className={cn(buttonVariants(), 'mt-2')}>
          {cta}
        </Link>
      ) : null}
    </div>
  )
}
