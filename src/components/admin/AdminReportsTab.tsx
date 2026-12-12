import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAdminReports } from '@/hooks/use-admin-api'
import { api } from '@/services/api'
import { formatManilaDateTime } from '@/lib/date-time'
import type { AdminReportDTO, ReportStatus } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill } from './admin-shared'

const PAGE_SIZE = 20

const STATUS_TONE: Record<ReportStatus, 'gray' | 'green' | 'blue' | 'amber' | 'red'> = {
  PENDING: 'amber',
  APPEALED: 'amber',
  REFUNDED: 'green',
  RESOLVED: 'green',
  REJECTED: 'red',
}

const STATUS_LABEL: Record<ReportStatus, string> = {
  PENDING: 'Pending',
  APPEALED: 'Appealed',
  REFUNDED: 'Refunded',
  RESOLVED: 'Resolved',
  REJECTED: 'Dismissed',
}

const TARGET_LABEL: Record<string, string> = {
  GIG: 'Gig',
  MERCHANT: 'Store',
  SERVICE: 'Service',
  PROPERTY: 'Property',
  MERCHANT_ORDER: 'Delivery order',
  PABILI_ORDER: 'Pabili order',
}

function targetLabel(report: AdminReportDTO): string {
  if (report.type === 'USER_REPORT') return report.targetName ?? `User #${report.targetUserId ?? '?'}`
  const kind = report.targetKind ? (TARGET_LABEL[report.targetKind] ?? report.targetKind) : 'Listing'
  return `${kind} #${report.targetId ?? '?'}`
}

/** Admin queue for user and listing reports. No refunds and no appeals here. */
export function AdminReportsTab() {
  const [status, setStatus] = useState<'ALL' | ReportStatus>('PENDING')
  const [page, setPage] = useState(0)
  const [active, setActive] = useState<AdminReportDTO | null>(null)
  const [note, setNote] = useState('')
  const [disableTarget, setDisableTarget] = useState(false)
  const [saving, setSaving] = useState(false)

  const params = {
    scope: 'TARGET' as const,
    page,
    size: PAGE_SIZE,
    ...(status === 'ALL' ? {} : { status }),
  }
  const { data, error, isLoading, mutate } = useAdminReports(params)
  const reports = data?.content ?? []

  function openDialog(report: AdminReportDTO) {
    setActive(report)
    setNote('')
    setDisableTarget(false)
  }

  async function suspendRider() {
    if (!active?.riderId) return
    setSaving(true)
    try {
      await api.admin.moderatePartnerRider(active.riderId, {
        action: 'SUSPEND',
        note: note.trim() || 'Suspended from a client report',
      })
      toast.success('Rider suspended')
      setActive(null)
      await mutate()
    } catch (e) {
      toast.error('Could not suspend the rider', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  async function decide(action: 'DISMISS' | 'RESOLVE') {
    if (!active) return
    setSaving(true)
    try {
      await api.admin.resolveReport(active.id, {
        action,
        note: note.trim() || undefined,
        disableTarget: action === 'RESOLVE' ? disableTarget || undefined : undefined,
      })
      toast.success(action === 'DISMISS' ? 'Report dismissed' : 'Report resolved')
      setActive(null)
      await mutate()
    } catch (e) {
      toast.error('Could not save the decision', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3 px-4 pt-3">
        <div className="flex min-w-[160px] flex-col gap-1.5">
          <Label htmlFor="report-status">Status</Label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as 'ALL' | ReportStatus)
              setPage(0)
            }}
          >
            <SelectTrigger id="report-status" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="RESOLVED">Resolved</SelectItem>
              <SelectItem value="REJECTED">Dismissed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <p className="pb-2 text-xs text-muted-foreground">User profile and listing reports.</p>
      </div>

      {isLoading ? <Loading label="Loading reports" /> : null}
      {error ? <EmptyState title="Could not load reports" body="Check your connection and try again." /> : null}
      {!isLoading && !error && reports.length === 0 ? (
        <EmptyState title="No reports here" body="Nothing matches this status." />
      ) : null}

      <ul className="flex flex-col gap-3 px-4">
        {reports.map((report) => (
          <li key={report.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill label={STATUS_LABEL[report.status]} tone={STATUS_TONE[report.status]} />
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                {report.type === 'USER_REPORT' ? 'User report' : 'Listing report'}
              </span>
              <span className="ml-auto text-xs text-muted-foreground">#{report.id}</span>
            </div>
            <p className="text-sm">
              <span className="font-semibold">{report.reporterName ?? 'Someone'}</span> reported{' '}
              <span className="font-semibold">{targetLabel(report)}</span>
            </p>
            <p className="text-sm text-muted-foreground">Reason: {report.reason}</p>
            {report.note ? <p className="text-sm text-foreground/80">“{report.note}”</p> : null}
            {report.adminNote ? (
              <p className="text-xs text-muted-foreground">Admin note: {report.adminNote}</p>
            ) : null}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{formatManilaDateTime(report.reportedAt, { dateStyle: 'medium', timeStyle: 'short' })}</span>
              {report.status === 'PENDING' ? (
                <Button type="button" className="h-8 px-3 text-xs" onClick={() => openDialog(report)}>
                  Review
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {data ? (
        <Pagination
          page={data.number}
          totalPages={data.totalPages}
          totalElements={data.totalElements}
          onPageChange={setPage}
        />
      ) : null}

      <Dialog open={active !== null} onOpenChange={(open) => !open && !saving && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review report #{active?.id}</DialogTitle>
            <DialogDescription>
              Dismiss it when there is no violation. Resolve it when there is. Resolving a user report can also
              suspend the reported account.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="admin-report-note">Admin note (optional)</Label>
            <Textarea
              id="admin-report-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={3}
            />
          </div>
          {active?.type === 'USER_REPORT' && active.targetUserId ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={disableTarget}
                onChange={(e) => setDisableTarget(e.target.checked)}
                className="mt-0.5 size-4 shrink-0"
              />
              <span>Also suspend the reported user (they cannot log in until an admin restores the account)</span>
            </label>
          ) : null}
          {active?.riderId ? (
            <Button type="button" variant="destructive" className="h-11" onClick={() => void suspendRider()} disabled={saving}>
              Suspend rider
            </Button>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" onClick={() => decide('DISMISS')} disabled={saving}>
              Dismiss
            </Button>
            <Button type="button" className="h-11 font-bold" onClick={() => decide('RESOLVE')} disabled={saving}>
              Resolve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
