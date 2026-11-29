import { useEffect, useMemo, useState } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Loader2, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAdminReports } from '@/hooks/use-admin-api'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE, describeAdminDateRange, getAdminDateRangeBounds } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE, describeAdminTimeRange, filterAdminRecordsByTime, getAdminTimeRangeBounds } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import { excelDate, exportAdminXlsx } from '@/lib/admin-xlsx'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import { formatManilaDateTime, parseManilaDateTime } from '@/lib/date-time'
import type { AdminReportDTO, ReportStatus } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Pending',
  APPEALED: 'Appealed',
  REFUNDED: 'Refunded',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
}

const REPORT_STATUS_FILTER_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Open reports (pending)',
  APPEALED: 'Pending appeals',
  REFUNDED: 'Refunded',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
}

function reportTone(status: ReportStatus): 'gray' | 'green' | 'blue' | 'amber' | 'red' {
  switch (status) {
    case 'PENDING':
    case 'APPEALED':
      return 'amber'
    case 'REFUNDED':
    case 'RESOLVED':
      return 'green'
    case 'REJECTED':
      return 'red'
  }
  return 'gray'
}

function normalizeReportSearch(value: string): string {
  const normalized = value.trim().replace(/\s+/g, ' ')
  return normalized.replace(/^#\s*(?=\d+$)/, '')
}

export function AdminDisputesTab({
  status,
  onStatusChange,
}: {
  status: 'ALL' | ReportStatus
  onStatusChange: (status: 'ALL' | ReportStatus) => void
}) {
  const { mutate } = useSWRConfig()
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [dateRange, setDateRange] = useState(DEFAULT_ADMIN_DATE_RANGE)
  const [timeRange, setTimeRange] = useState(DEFAULT_ADMIN_TIME_RANGE)
  const [draftStatus, setDraftStatus] = useState(status)
  const [draftDateRange, setDraftDateRange] = useState(dateRange)
  const [draftTimeRange, setDraftTimeRange] = useState(timeRange)
  const [page, setPage] = useState(0)
  const [resolveId, setResolveId] = useState<number | null>(null)
  const dateBounds = useMemo(() => getAdminDateRangeBounds(dateRange), [dateRange])
  const timeBounds = useMemo(() => getAdminTimeRangeBounds(timeRange), [timeRange])
  const normalizedQ = normalizeReportSearch(debouncedQ)
  const activeFilterCount =
    Number(status !== 'ALL') +
    Number(dateRange.preset !== 'ALL_TIME') +
    Number(timeRange.preset !== 'ALL_DAY')

  const params = useMemo(
    () => ({
      q: normalizedQ || undefined,
      status: status === 'ALL' ? undefined : status,
      ...dateBounds,
      ...timeBounds,
      page,
      size: PAGE_SIZE,
    }),
    [normalizedQ, status, dateBounds.startDate, dateBounds.endDate, timeBounds.timeStartSeconds, timeBounds.timeEndSeconds, timeBounds.timeEndInclusive, page],
  )

  const { data, error, isLoading, mutate: mutateReports } = useAdminReports(params)

  useEffect(() => {
    setPage(0)
  }, [status, dateRange, normalizedQ, timeRange])

  function openFilters() {
    setDraftStatus(status)
    setDraftDateRange(dateRange)
    setDraftTimeRange({ ...timeRange })
  }

  function resetDraftFilters() {
    setDraftStatus('ALL')
    setDraftDateRange(DEFAULT_ADMIN_DATE_RANGE)
    setDraftTimeRange({ ...DEFAULT_ADMIN_TIME_RANGE })
  }

  function applyDraftFilters() {
    onStatusChange(draftStatus)
    setDateRange(draftDateRange)
    setTimeRange(draftTimeRange)
    setPage(0)
  }

  const rows = data?.content ?? []
  const exportReport = () => exportAdminXlsx<AdminReportDTO>({
    reportName: 'Admin Disputes Report',
    fileName: 'kanto-jobs-disputes',
    filters: [
      ['Status', status === 'ALL' ? 'All statuses' : REPORT_STATUS_FILTER_LABELS[status]],
      ['Date range', describeAdminDateRange(dateRange)],
      ['Time of day', describeAdminTimeRange(timeRange)],
      ['Search query', normalizedQ || 'All disputes'],
    ],
    columns: [
      { header: 'Report ID', key: 'id', width: 14, value: (report) => report.id },
      { header: 'Gig title', key: 'jobTitle', width: 32, value: (report) => report.jobTitle ?? '' },
      { header: 'Reporter', key: 'reporterName', width: 26, value: (report) => report.reporterName ?? '' },
      { header: 'Target', key: 'targetName', width: 26, value: (report) => report.targetName ?? '' },
      { header: 'Reason', key: 'reason', width: 48, value: (report) => report.reason },
      { header: 'Admin note', key: 'note', width: 40, value: (report) => report.note ?? '' },
      { header: 'Status', key: 'status', width: 18, value: (report) => REPORT_STATUS_LABELS[report.status] },
      { header: 'Reported at', key: 'reportedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.reportedAt) },
      { header: 'Appeal filed at', key: 'appealedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.appealedAt) },
      { header: 'Appeal deadline', key: 'appealDeadline', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.appealDeadline) },
      { header: 'Refunded', key: 'refunded', width: 14, value: (report) => report.refunded ? 'Yes' : 'No' },
      { header: 'Refunded at', key: 'refundedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.refundedAt) },
    ],
    loadPage: (exportPage, size) => api.admin.reports({ ...params, page: exportPage, size }),
    filterRows: (reports) => filterAdminRecordsByTime(reports, timeRange, (report) => report.reportedAt),
  })

  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex flex-col gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(event) => {
              setQ(event.currentTarget.value)
              setPage(0)
            }}
            aria-label="Search disputes"
            placeholder="Search gig ID, user ID, client ID, name, or reason..."
            className="h-11 w-full min-w-0 rounded-2xl border border-border bg-background pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-orange-400 focus:ring-2 focus:ring-orange-400/20"
          />
          {q ? (
            <button
              type="button"
              onClick={() => {
                setQ('')
                setPage(0)
              }}
              aria-label="Clear dispute search"
              className="absolute right-2.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="flex min-w-0 items-center gap-2.5">
          <GenerateReportButton className="min-w-0 flex-1" onGenerate={exportReport} />
        <AdminFiltersSheet
          activeCount={activeFilterCount}
          onOpen={openFilters}
          onReset={resetDraftFilters}
          onApply={applyDraftFilters}
          applyLabel={draftTimeRange.preset === 'CUSTOM_TIME' ? 'Save Filter' : 'Apply'}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Status</Label>
              <Select
                value={draftStatus}
                onValueChange={(value) => setDraftStatus((value as 'ALL' | ReportStatus) ?? 'ALL')}
              >
                <SelectTrigger className={cn(
                  'h-10 w-full min-w-0 rounded-2xl',
                  draftStatus !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                )}>
                  <SelectValue className="min-w-0 truncate">
                    {draftStatus === 'ALL' ? 'All statuses' : REPORT_STATUS_FILTER_LABELS[draftStatus]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  {(Object.keys(REPORT_STATUS_LABELS) as ReportStatus[]).map((reportStatus) => (
                    <SelectItem key={reportStatus} value={reportStatus}>
                      {REPORT_STATUS_FILTER_LABELS[reportStatus]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Date range</Label>
              <AdminDateRangeFilter value={draftDateRange} onChange={setDraftDateRange} />
            </div>
            <AdminTimeRangeFilter value={draftTimeRange} onChange={setDraftTimeRange} />
          </div>
        </AdminFiltersSheet>
        </div>
      </div>

      {isLoading && !data ? (
        <Loading label="Loading reports" />
      ) : error ? (
        <EmptyState
          title="Could not load reports"
          body={error instanceof Error ? error.message : 'Please try again in a moment.'}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No reports" body="There are no disputes matching these filters." />
      ) : (
        <>
        <ul className="flex flex-col gap-3 px-4 md:hidden">
          {rows.map((r) => {
            const appealDeadline = parseManilaDateTime(r.appealDeadline)
            const appealOpen = appealDeadline ? appealDeadline.getTime() > Date.now() : false
            const canResolve = r.status === 'PENDING' || r.status === 'APPEALED'
            return (
              <li key={r.id} className="min-w-0 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-col gap-3">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{r.jobTitle ?? 'Gig report'}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Report #{r.id}</p>
                    </div>
                    <StatusPill label={REPORT_STATUS_LABELS[r.status]} tone={reportTone(r.status)} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {r.appealedAt ? <StatusPill label="Appeal filed" tone="amber" /> : null}
                    {r.appealDeadline ? (
                      <StatusPill label={appealOpen ? 'Appeal open' : 'Appeal closed'} tone={appealOpen ? 'amber' : 'gray'} />
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/50 p-3 text-sm">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reporter</p>
                      <p className="truncate font-medium">{r.reporterName ?? '—'}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Target</p>
                      <p className="truncate font-medium">{r.targetName ?? '—'}</p>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Reason</p>
                    <p className="break-words text-sm leading-relaxed">{r.reason}</p>
                    {r.note ? <p className="mt-1 break-words text-xs text-muted-foreground">{r.note}</p> : null}
                  </div>

                  <div className="flex justify-end border-t border-border pt-3">
                    <Button size="sm" disabled={!canResolve} onClick={() => setResolveId(r.id)}>
                      Resolve
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="hidden overflow-x-auto px-4 md:block">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Report / Gig</th>
                <th className="px-3 py-2 text-left font-semibold">Reporter / Target</th>
                <th className="px-3 py-2 text-left font-semibold">Status</th>
                <th className="px-3 py-2 text-left font-semibold">Appeal window</th>
                <th className="px-3 py-2 text-left font-semibold">Reported</th>
                <th className="px-3 py-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const appealDeadline = parseManilaDateTime(r.appealDeadline)
                const appealOpen = appealDeadline ? appealDeadline.getTime() > Date.now() : false
                const canResolve = r.status === 'PENDING' || r.status === 'APPEALED'
                return (
                  <tr key={r.id}>
                    <td className="max-w-48 px-3 py-2">
                      <p className="font-semibold">Report #{r.id}</p>
                      <p className="truncate text-xs text-muted-foreground">{r.jobTitle ?? 'Gig report'}</p>
                    </td>
                    <td className="max-w-48 px-3 py-2 text-xs">
                      <p className="truncate font-medium">{r.reporterName ?? '—'}</p>
                      <p className="truncate text-muted-foreground">to {r.targetName ?? '—'}</p>
                    </td>
                    <td className="px-3 py-2">
                      <StatusPill label={REPORT_STATUS_LABELS[r.status]} tone={reportTone(r.status)} />
                    </td>
                    <td className="px-3 py-2">
                      {r.appealDeadline ? (
                        <StatusPill label={appealOpen ? '24h appeal open' : 'Appeal closed'} tone={appealOpen ? 'amber' : 'gray'} />
                      ) : r.appealedAt ? (
                        <StatusPill label="Appeal filed" tone="amber" />
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {formatManilaDateTime(r.reportedAt, { dateStyle: 'medium', timeStyle: 'short' }) || '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button size="sm" disabled={!canResolve} onClick={() => setResolveId(r.id)}>
                        Resolve
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      <Pagination
        page={data?.number ?? page}
        totalPages={data?.totalPages ?? 1}
        totalElements={data?.totalElements ?? 0}
        onPageChange={setPage}
      />

      <ResolveReportDialog
        reportId={resolveId}
        onOpenChange={(open) => !open && setResolveId(null)}
        onResolved={async () => {
          await mutateReports()
          await mutate('/admin/overview')
        }}
      />
    </div>
  )
}

function ResolveReportDialog({
  reportId,
  onOpenChange,
  onResolved,
}: {
  reportId: number | null
  onOpenChange: (open: boolean) => void
  onResolved: () => void | Promise<void>
}) {
  const [detail, setDetail] = useState<AdminReportDTO | null>(null)
  const [detailError, setDetailError] = useState<Error | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [action, setAction] = useState<'REFUND' | 'REJECT'>('REFUND')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [detailRequest, setDetailRequest] = useState(0)

  // Load the full report (with appeal info) whenever the dialog opens for a new report.
  useEffect(() => {
    if (reportId == null) {
      setDetail(null)
      setDetailError(null)
      setLoadingDetail(false)
      return
    }
    let cancelled = false
    setLoadingDetail(true)
    setDetail(null)
    setDetailError(null)
    setAction('REFUND')
    setNote('')
    api.admin
      .report(reportId)
      .then((d) => {
        if (!cancelled) setDetail(d)
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setDetail(null)
          setDetailError(cause instanceof Error ? cause : new Error('Could not load report details.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false)
      })
    return () => {
      cancelled = true
    }
  }, [reportId, detailRequest])

  async function submit() {
    if (reportId == null) return
    setSaving(true)
    try {
      try {
        await api.admin.resolveReport(reportId, { action, note: note.trim() || undefined })
      } catch (e) {
        toast.error('Could not resolve report', { description: e instanceof Error ? e.message : 'Please try again.' })
        return
      }

      toast.success(action === 'REFUND' ? 'Report resolved — GigCoin refunded' : 'Report rejected', {
        description: `Report #${reportId} has been ${action === 'REFUND' ? 'refunded' : 'rejected'}.`,
      })
      onOpenChange(false)
      try {
        await onResolved()
      } catch (e) {
        toast.error('Report was resolved, but the admin data could not refresh', {
          description: e instanceof Error ? e.message : 'Refresh the page to see the latest data.',
        })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={reportId != null} onOpenChange={(open) => { if (!saving) onOpenChange(open) }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Resolve report{reportId != null ? ` #${reportId}` : ''}</DialogTitle>
          <DialogDescription>
            {loadingDetail
              ? 'Loading report…'
              : detailError
                ? 'Could not load report details.'
                : detail?.reason ?? 'No additional details.'}
          </DialogDescription>
        </DialogHeader>

        {detailError ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs" role="alert">
            <span>{detailError.message}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setDetailRequest((current) => current + 1)}>
              Retry
            </Button>
          </div>
        ) : null}

        {detail && (detail.appealReason || detail.appealedAt) ? (
          <div className="flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
            <StatusPill label="Appeal filed" tone="amber" />
            {detail.appealReason ? <p className="leading-relaxed">{detail.appealReason}</p> : null}
          </div>
        ) : null}

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label>Action</Label>
            <Select value={action} onValueChange={(v) => setAction((v as 'REFUND' | 'REJECT') ?? 'REFUND')}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="REFUND">Refund GigCoin to reporter</SelectItem>
                <SelectItem value="REJECT">Reject report</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resolve-note">Note (optional)</Label>
            <Textarea
              id="resolve-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add an internal note about this decision"
              className="min-h-20"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            className="h-10 font-bold"
            variant={action === 'REJECT' ? 'destructive' : 'default'}
            onClick={submit}
            disabled={saving || loadingDetail || Boolean(detailError) || !detail}
          >
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}