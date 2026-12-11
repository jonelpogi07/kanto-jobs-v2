import { useState } from 'react'
import { Flag } from 'lucide-react'
import { ReportTargetSheet, type ReportTarget } from '@/components/report-target-sheet'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

/** Small "Report" link for a gig, store, service or property. Hidden when logged out. */
export function ReportListingButton({
  kind,
  targetId,
  title,
  className,
}: {
  kind: 'GIG' | 'MERCHANT' | 'SERVICE' | 'PROPERTY'
  targetId: number
  title?: string
  className?: string
}) {
  const { isAuthenticated } = useAuth()
  const [open, setOpen] = useState(false)
  if (!isAuthenticated) return null

  const target: ReportTarget = { type: 'LISTING_REPORT', targetKind: kind, targetId, title }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex items-center gap-1.5 self-center rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
          className,
        )}
      >
        <Flag className="size-3.5" aria-hidden="true" />
        Report this listing
      </button>
      <ReportTargetSheet open={open} onClose={() => setOpen(false)} target={target} />
    </>
  )
}
