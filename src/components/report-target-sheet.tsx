import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { TARGET_REPORT_REASONS, TARGET_REPORT_REASON_LABELS, type TargetReportReason } from '@/lib/legal'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'

export type ReportTarget =
  | { type: 'USER_REPORT'; targetUserId: number; title?: string }
  | { type: 'LISTING_REPORT'; targetKind: 'GIG' | 'MERCHANT' | 'SERVICE' | 'PROPERTY'; targetId: number; title?: string }

/** Reason picker for a user or listing report. A duplicate pending report shows the 409 message inline. */
export function ReportTargetSheet({
  open,
  onClose,
  target,
}: {
  open: boolean
  onClose: () => void
  target: ReportTarget | null
}) {
  const [reason, setReason] = useState<TargetReportReason | null>(null)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!target) return null

  async function submit() {
    if (!target || !reason) return
    setLoading(true)
    setError(null)
    try {
      await api.reports.createTarget({
        type: target.type,
        targetUserId: target.type === 'USER_REPORT' ? target.targetUserId : undefined,
        targetKind: target.type === 'LISTING_REPORT' ? target.targetKind : undefined,
        targetId: target.type === 'LISTING_REPORT' ? target.targetId : undefined,
        reason,
        note: note.trim() || undefined,
      })
      toast.success('Report sent', { description: 'An admin will review it.' })
      setReason(null)
      setNote('')
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the report. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title={target.title ? `Report ${target.title}` : 'Report'}>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        <p className="text-sm text-muted-foreground">Pick the reason. An admin reviews every report.</p>
        <div role="radiogroup" aria-label="Reason" className="flex flex-col gap-2">
          {TARGET_REPORT_REASONS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={reason === value}
              onClick={() => setReason(value)}
              className={cn(
                'rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors',
                reason === value
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                  : 'border-border bg-card hover:bg-secondary',
              )}
            >
              {TARGET_REPORT_REASON_LABELS[value]}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-note">What happened? (optional)</Label>
          <Textarea
            id="report-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="Short note for the admin"
          />
        </div>
        {error ? (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <Button className="h-12 w-full font-bold" onClick={submit} disabled={!reason || loading}>
          {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          Send report
        </Button>
      </div>
    </BottomSheetModal>
  )
}
