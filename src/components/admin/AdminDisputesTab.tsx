import { useEffect, useMemo, useState, useCallback } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Loader2, Search, X, ChevronLeft, ChevronRight } from 'lucide-react'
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
import type { AdminReportDTO, ReportStatus, AppealEvidence } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill, useDebouncedValue } from './admin-shared'
import { createPortal } from 'react-dom'

const PAGE_SIZE = 20
const MAX_INTERNAL_NOTE_LENGTH = 500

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

function isEvidenceImage(file: AppealEvidence): boolean {
  const type = file.type || file.mimeType || file.contentType || file.mime_type || ''
  const dataUrl = file.dataUrl || file.data_url || file.url || file.previewUrl || ''
  const name = file.name || file.fileName || ''

  if (type.toLowerCase().startsWith('image/')) return true
  if (dataUrl.toLowerCase().startsWith('data:image/')) return true

  const lowerName = name.toLowerCase()
  return (
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp') ||
    lowerName.endsWith('.gif') ||
    lowerName.endsWith('.bmp') ||
    lowerName.endsWith('.avif')
  )
}

function EvidenceList({ evidences, onPreview }: { evidences: AppealEvidence[]; onPreview: (file: AppealEvidence, index: number) => void }) {
  return (
    <div className="min-w-0 space-y-2">
      {evidences.map((file, index) => {
        const isImg = isEvidenceImage(file)
        const hasPreview = Boolean(file.dataUrl)
        const content = (
          <>
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-200 bg-white/70 text-[10px] font-semibold text-amber-700 dark:border-amber-800/50 dark:bg-slate-950/50 dark:text-amber-200">
              {isImg && hasPreview ? (
                <img
                  src={file.dataUrl}
                  alt={file.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                (isImg ? 'IMG' : 'PDF')
              )}
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-medium" title={file.name}>{file.name}</span>
          </>
        )
        const baseClass =
          'flex w-full min-w-0 items-center gap-2 rounded-xl border border-amber-200 bg-white/60 p-2 dark:border-amber-800/50 dark:bg-slate-950/40'
        return hasPreview ? (
          <a
            key={file.id}
            href={file.dataUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(baseClass, 'transition hover:border-amber-300 hover:bg-white/80 dark:hover:border-amber-700/60 dark:hover:bg-slate-950/60')}
            onClick={(event) => {
              event.preventDefault()
              onPreview(file, index)
            }}
          >
            {content}
          </a>
        ) : (
          <div key={file.id} className={baseClass} onClick={() => onPreview(file, index)}>
            {content}
          </div>
        )
      })}
    </div>
  )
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
      { header: 'Report type', key: 'type', width: 18, value: (report) => report.type === 'CHAT_REPORT' ? 'Chat Report' : 'Gig Report' },
      { header: 'Chat thread ID', key: 'chatThreadId', width: 18, value: (report) => report.chatThreadId ?? '' },
      { header: 'Reason', key: 'reason', width: 48, value: (report) => report.reason },
      { header: 'Reporter details', key: 'note', width: 40, value: (report) => report.note ?? '' },
      { header: 'Chat excerpt', key: 'chatSnapshot', width: 64, value: (report) => report.chatSnapshot ?? '' },
      { header: 'Admin note', key: 'adminNote', width: 40, value: (report) => report.adminNote ?? '' },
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
            placeholder="Search gig/user IDs, names, data farming, or reason..."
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
            const appealOpen = (r.status === 'PENDING' || r.status === 'APPEALED') && appealDeadline ? appealDeadline.getTime() > Date.now() : false
            const canResolve = r.status === 'PENDING' || r.status === 'APPEALED'
            return (
              <li key={r.id} className="min-w-0 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-col gap-3">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{r.jobTitle ?? 'Gig report'}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">Report #{r.id}</p>
                      {r.type === 'CHAT_REPORT' ? <StatusPill label="Chat Report" tone="blue" /> : null}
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
                const appealOpen = (r.status === 'PENDING' || r.status === 'APPEALED') && appealDeadline ? appealDeadline.getTime() > Date.now() : false
                const canResolve = r.status === 'PENDING' || r.status === 'APPEALED'
                return (
                  <tr key={r.id}>
                    <td className="max-w-48 px-3 py-2">
                      <p className="font-semibold">Report #{r.id}</p>
                      <p className="truncate text-xs text-muted-foreground">{r.jobTitle ?? 'Gig report'}</p>
                      {r.type === 'CHAT_REPORT' ? <StatusPill label="Chat Report" tone="blue" /> : null}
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
  const [action, setAction] = useState<'REFUND' | 'REJECT' | 'RESOLVE'>('REFUND')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [detailRequest, setDetailRequest] = useState(0)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)
  const [previewEvidences, setPreviewEvidences] = useState<AppealEvidence[]>([])

  const handlePreview = useCallback((file: AppealEvidence, index: number) => {
    setPreviewEvidences(detail?.appealEvidences ?? [])
    setPreviewIndex(index)
  }, [detail?.appealEvidences])

  const closePreview = useCallback((event?: React.MouseEvent) => {
    event?.stopPropagation()
    setPreviewIndex(null)
    setPreviewEvidences([])
  }, [])

  const navigatePreview = useCallback((direction: 'prev' | 'next') => {
    setPreviewIndex((current) => {
      if (current === null) return null
      const evidences = detail?.appealEvidences ?? []
      if (evidences.length === 0) return current
      if (direction === 'prev') {
        return current === 0 ? evidences.length - 1 : current - 1
      } else {
        return current === evidences.length - 1 ? 0 : current + 1
      }
    })
  }, [detail?.appealEvidences])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (previewIndex === null) return
      const evidences = detail?.appealEvidences ?? []
      if (evidences.length === 0) return
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        navigatePreview('prev')
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        navigatePreview('next')
      } else if (event.key === 'Escape') {
        event.preventDefault()
        closePreview()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [previewIndex, navigatePreview, closePreview, detail?.appealEvidences])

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
        if (!cancelled) {
          setDetail(d)
          setAction(d.type === 'CHAT_REPORT' ? 'RESOLVE' : 'REFUND')
        }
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

      toast.success(
        action === 'REFUND' ? 'Report resolved — GigCoin refunded' : action === 'RESOLVE' ? 'Chat report resolved' : 'Report rejected',
        {
          description: `Report #${reportId} has been ${action === 'REFUND' ? 'refunded' : action === 'RESOLVE' ? 'resolved' : 'rejected'}.`,
        },
      )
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
    <>
      <Dialog open={reportId != null} onOpenChange={(open) => { if (!saving) onOpenChange(open) }}>
        <DialogContent className="sm:max-w-sm max-h-[90dvh] flex flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle>Resolve report{reportId != null ? ` #${reportId}` : ''}</DialogTitle>
            <DialogDescription>
              {loadingDetail
                ? 'Loading report…'
                : detailError
                ? 'Could not load report details.'
                : detail?.reason ?? 'No additional details.'}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto pr-4 pb-4">
            {detailError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs" role="alert">
                <span>{detailError.message}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setDetailRequest((current) => current + 1)}>
                  Retry
                </Button>
              </div>
            ) : null}

            {detail?.type === 'CHAT_REPORT' ? (
              <div className="flex flex-col gap-2 rounded-2xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-100">
                <StatusPill label="Chat Report" tone="blue" />
                <p className="text-xs text-sky-800 dark:text-sky-200">
                  Thread #{detail.chatThreadId ?? detail.applicationId ?? '—'}
                  {detail.jobId != null ? ` · Gig #${detail.jobId}` : ''}
                </p>
                {detail.note ? <p className="break-words">{detail.note}</p> : null}
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide">Captured chat excerpt</p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-white/70 p-2 text-xs dark:bg-slate-950/60">
                    {detail.chatSnapshot || 'No text messages were available when this report was filed.'}
                  </pre>
                </div>
              </div>
            ) : null}

            {detail && (detail.appealReason || detail.appealedAt) ? (
              <div className="min-w-0 space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <StatusPill label="Appeal filed" tone="amber" className="pl-0" />
                  {detail.appealedAt ? (
                    <span className="min-w-0 truncate text-xs text-amber-700 dark:text-amber-300/80">
                      {formatManilaDateTime(detail.appealedAt, { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300/80">Details</p>
                <div className="min-w-0 space-y-1">
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">Reason:</span>
                  <p className="min-w-0 break-words leading-relaxed">{detail.appealReason || 'None provided'}</p>
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">Evidences:</span>
                  {detail.appealEvidences && detail.appealEvidences.length > 0 ? (
                    <EvidenceList evidences={detail.appealEvidences} onPreview={handlePreview} />
                  ) : (
                    <p className="min-w-0 break-words text-xs italic text-amber-700/80 dark:text-amber-300/70">None provided</p>
                  )}
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Action</Label>
                <Select value={action} onValueChange={(v) => setAction(v as 'REFUND' | 'REJECT' | 'RESOLVE')}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {detail?.type === 'CHAT_REPORT'
                      ? <SelectItem value="RESOLVE">Mark chat report resolved</SelectItem>
                      : <SelectItem value="REFUND">Refund GigCoin to reporter</SelectItem>}
                    <SelectItem value="REJECT">Reject report</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="resolve-note" className="flex items-center justify-between">
                  Internal note (optional)
                  <span className="text-xs text-muted-foreground">{note.length}/{MAX_INTERNAL_NOTE_LENGTH}</span>
                </Label>
                <Textarea
                  id="resolve-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, MAX_INTERNAL_NOTE_LENGTH))}
                  maxLength={MAX_INTERNAL_NOTE_LENGTH}
                  placeholder="Add an internal note about this decision"
                  className="h-20 resize-none field-sizing-fixed"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="shrink-0 border-t border-border pt-4 mt-auto">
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
      {previewIndex !== null && previewEvidences.length > 0 ? (
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center"
            onClick={closePreview}
            aria-hidden="true"
            role="dialog"
            aria-modal="true"
            aria-label="Evidence preview"
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <div
              className="relative z-10 flex flex-col w-full max-w-md w-[92vw] max-h-[680px] h-[76dvh] items-center rounded-2xl border border-background bg-background shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="shrink-0 w-full flex items-center justify-between gap-2 p-3 border-b border-border">
                <div className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                  {previewEvidences[previewIndex].name}
                </div>
                <div className="shrink-0 flex items-center gap-2 text-sm text-muted-foreground">
                  {previewEvidences.length > 1 && (
                    <span className="whitespace-nowrap">
                      {previewIndex + 1} / {previewEvidences.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={closePreview}
                    className="shrink-0 rounded-full p-1.5 text-foreground/60 hover:text-foreground hover:bg-secondary transition-colors"
                    aria-label="Close preview"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 w-full flex items-center justify-center p-3 overflow-hidden">
                {isEvidenceImage(previewEvidences[previewIndex]) ? (
                  <img
                    src={previewEvidences[previewIndex].dataUrl}
                    alt={previewEvidences[previewIndex].name}
                    className="max-h-full max-w-full object-contain rounded-xl border border-border"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 text-xs text-muted-foreground">
                    <div className="size-24 shrink-0 rounded-xl border border-border flex items-center justify-center bg-secondary/50">PDF</div>
                    <p className="min-w-0 truncate max-w-[400px]" title={previewEvidences[previewIndex].name}>
                      {previewEvidences[previewIndex].name}
                    </p>
                    <a
                      href={previewEvidences[previewIndex].dataUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm underline underline-offset-4 text-foreground hover:underline"
                    >
                      Open file
                    </a>
                  </div>
                )}
              </div>

              {previewEvidences.length > 1 && (
                <div className="shrink-0 w-full flex items-center justify-between gap-2 p-3 border-t border-border">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => navigatePreview('prev')}
                    aria-label="Previous evidence"
                    disabled={previewEvidences.length <= 1}
                  >
                    <ChevronLeft className="h-5 w-5" />
                    <span className="sr-only">Previous evidence</span>
                  </Button>
                  <span className="flex-1 text-center text-sm text-muted-foreground">
                    {previewIndex + 1} / {previewEvidences.length}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => navigatePreview('next')}
                    aria-label="Next evidence"
                    disabled={previewEvidences.length <= 1}
                  >
                    <ChevronRight className="h-5 w-5" />
                    <span className="sr-only">Next evidence</span>
                  </Button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      ) : null}
    </>
  )
}