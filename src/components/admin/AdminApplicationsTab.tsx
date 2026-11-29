import { useEffect, useMemo, useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { JobStatusBadge } from '@/components/badges'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE, describeAdminDateRange, getAdminDateRangeBounds } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE, describeAdminTimeRange, filterAdminRecordsByTime, getAdminTimeRangeBounds } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import { useAdminApplications } from '@/hooks/use-admin-api'
import { APPLICATION_STATUS_LABELS, formatLocation, formatPay } from '@/lib/format'
import { excelDate, exportAdminXlsx } from '@/lib/admin-xlsx'
import { api } from '@/services/api'
import { cn } from '@/lib/utils'
import { formatManilaDateTime } from '@/lib/date-time'
import type { AdminApplicationDTO, ApplicationStatus } from '@/types'
import { EmptyState, Loading, Pagination, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20
const formatApplicationTimestamp = (value: string | null | undefined) =>
  formatManilaDateTime(value, { dateStyle: 'medium', timeStyle: 'short' })

const APPLICATION_BADGE_STYLES: Record<ApplicationStatus, string> = {
  INVITED: 'bg-primary-soft text-orange-700 dark:text-orange-300',
  PENDING: 'bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300',
  SCREENING: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
  ACCEPTED: 'bg-success-soft text-emerald-700 dark:text-emerald-300',
  REJECTED: 'bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300',
  CANCELLED: 'bg-secondary text-muted-foreground',
}

function AdminApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4',
        APPLICATION_BADGE_STYLES[status],
      )}
    >
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  )
}

export function AdminApplicationsTab({
  status,
  onStatusChange,
}: {
  status: 'ALL' | ApplicationStatus
  onStatusChange: (status: 'ALL' | ApplicationStatus) => void
}) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [dateRange, setDateRange] = useState(DEFAULT_ADMIN_DATE_RANGE)
  const [timeRange, setTimeRange] = useState(DEFAULT_ADMIN_TIME_RANGE)
  const [draftStatus, setDraftStatus] = useState(status)
  const [draftDateRange, setDraftDateRange] = useState(dateRange)
  const [draftTimeRange, setDraftTimeRange] = useState(timeRange)
  const debouncedQ = useDebouncedValue(q)
  const dateBounds = useMemo(() => getAdminDateRangeBounds(dateRange), [dateRange])
  const timeBounds = useMemo(() => getAdminTimeRangeBounds(timeRange), [timeRange])
  const activeFilterCount =
    Number(status !== 'ALL') +
    Number(dateRange.preset !== 'ALL_TIME') +
    Number(timeRange.preset !== 'ALL_DAY')

  const params = useMemo(
    () => ({
      q: debouncedQ.trim() || undefined,
      status: status === 'ALL' ? undefined : status,
      ...dateBounds,
      ...timeBounds,
      page,
      size: PAGE_SIZE,
    }),
    [debouncedQ, status, dateBounds.startDate, dateBounds.endDate, timeBounds.timeStartSeconds, timeBounds.timeEndSeconds, timeBounds.timeEndInclusive, page],
  )

  const { data, error, isLoading } = useAdminApplications(params)

  useEffect(() => {
    setPage(0)
  }, [status, dateRange, timeRange])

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
  const exportReport = () => exportAdminXlsx<AdminApplicationDTO>({
    reportName: 'Admin Applications Report',
    fileName: 'kanto-jobs-applications',
    filters: [
      ['Search', debouncedQ.trim() || 'Any'],
      ['Status', status === 'ALL' ? 'All statuses' : APPLICATION_STATUS_LABELS[status]],
      ['Date range', describeAdminDateRange(dateRange)],
      ['Time of day', describeAdminTimeRange(timeRange)],
    ],
    columns: [
      { header: 'Application ID', key: 'id', width: 16, value: (application) => application.id },
      { header: 'Gig title', key: 'gigTitle', width: 32, value: (application) => application.gigTitle ?? `Gig #${application.gigId ?? '—'}` },
      { header: 'Location', key: 'location', width: 30, value: (application) => formatLocation(application.barangay, application.city) || '' },
      { header: 'Gigster', key: 'applicantName', width: 26, value: (application) => application.applicantName ?? '' },
      { header: 'Gigster email', key: 'applicantEmail', width: 32, value: (application) => application.applicantEmail ?? '' },
      { header: 'Client', key: 'posterName', width: 26, value: (application) => application.posterName ?? '' },
      { header: 'Client email', key: 'posterEmail', width: 32, value: (application) => application.posterEmail ?? '' },
      { header: 'Rate (₱)', key: 'gigAmount', width: 16, numFmt: '₱#,##0.00', value: (application) => application.gigAmount },
      { header: 'Compensation type', key: 'compensationType', width: 22, value: (application) => application.compensationType ?? '' },
      { header: 'Gig status', key: 'gigStatus', width: 18, value: (application) => application.gigStatus ?? '' },
      { header: 'Application status', key: 'status', width: 22, value: (application) => APPLICATION_STATUS_LABELS[application.status] },
      { header: 'Applied at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (application) => excelDate(application.createdAt) },
    ],
    loadPage: (exportPage, size) => api.admin.applications({
      ...params,
      q: debouncedQ.trim() || undefined,
      page: exportPage,
      size,
    }),
    filterRows: (applications) => filterAdminRecordsByTime(
      applications,
      timeRange,
      (application) => application.createdAt,
    ),
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-28 shrink-0 flex-col justify-center gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={q}
            onChange={(event) => {
              setQ(event.target.value)
              setPage(0)
            }}
            placeholder="Search gig, gigster, client, or location"
            className="h-11 min-w-0 pl-8"
            aria-label="Search applications"
          />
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
                  onValueChange={(value) => setDraftStatus((value as 'ALL' | ApplicationStatus) ?? 'ALL')}
                >
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftStatus !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftStatus === 'ALL' ? 'All statuses' : APPLICATION_STATUS_LABELS[draftStatus]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    {(Object.keys(APPLICATION_STATUS_LABELS) as ApplicationStatus[]).map((applicationStatus) => (
                      <SelectItem key={applicationStatus} value={applicationStatus}>
                        {APPLICATION_STATUS_LABELS[applicationStatus]}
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
        <Loading label="Loading applications" />
      ) : error ? (
        <EmptyState title="Could not load applications" body={error.message} />
      ) : rows.length === 0 ? (
        <EmptyState title="No applications found" body="Try adjusting your search or status filter." />
      ) : (
        <>
        <ul className="flex flex-col gap-3 px-4 md:hidden">
          {rows.map((application) => {
            const location = formatLocation(application.barangay, application.city)
            const rate =
              application.gigAmount != null && application.compensationType != null
                ? formatPay(application.gigAmount, application.compensationType)
                : '—'
            const appliedAt = formatApplicationTimestamp(application.createdAt)

            return (
              <li key={application.id} className="min-w-0 rounded-2xl border border-border bg-card p-4">
                <article className="flex min-w-0 flex-col gap-3">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-bold">
                        {application.gigTitle ?? `Gig #${application.gigId ?? '—'}`}
                      </h2>
                    </div>
                    <AdminApplicationStatusBadge status={application.status} />
                  </div>

                  <div className="min-w-0 space-y-1.5 text-xs">
                    <p className="min-w-0 break-words font-medium">
                      <span>{application.applicantName ?? 'Unknown gigster'}</span>
                      <span className="mx-1.5 text-muted-foreground" aria-label="applied to">→</span>
                      <span>{application.posterName ?? 'Unknown client'}</span>
                    </p>
                    <p className="flex min-w-0 items-center gap-1 text-muted-foreground">
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 break-words">{location || 'Location not provided'}</span>
                    </p>
                    <p className="break-all text-muted-foreground">
                      {application.applicantEmail ?? '—'} · {application.posterEmail ?? '—'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Gig rate</p>
                      <p className="text-sm font-bold text-success dark:text-emerald-400">{rate}</p>
                    </div>
                    {application.gigStatus ? (
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Gig status</p>
                        <JobStatusBadge status={application.gigStatus} />
                      </div>
                    ) : null}
                    <time
                      className="text-xs text-muted-foreground"
                      dateTime={application.createdAt ?? undefined}
                      title={appliedAt || undefined}
                    >
                      {appliedAt || 'Date unavailable'}
                    </time>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
        <div className="hidden overflow-x-auto px-4 md:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">Gig / Location</th>
                <th className="px-3 py-2 text-left font-semibold">Gigster</th>
                <th className="px-3 py-2 text-left font-semibold">Client</th>
                <th className="px-3 py-2 text-right font-semibold">Gig rate</th>
                <th className="px-3 py-2 text-left font-semibold">Status</th>
                <th className="px-3 py-2 text-left font-semibold">Applied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((application) => {
                const location = formatLocation(application.barangay, application.city)
                const rate =
                  application.gigAmount != null && application.compensationType != null
                    ? formatPay(application.gigAmount, application.compensationType)
                    : '—'
                const appliedAt = formatApplicationTimestamp(application.createdAt)
                return (
                  <tr key={application.id}>
                    <td className="max-w-56 px-3 py-2">
                      <p className="truncate font-semibold">{application.gigTitle ?? `Gig #${application.gigId ?? '—'}`}</p>
                      <p className="truncate text-xs text-muted-foreground">{location || 'Location not provided'}</p>
                    </td>
                    <td className="max-w-40 px-3 py-2">
                      <p className="truncate font-medium">{application.applicantName ?? 'Unknown gigster'}</p>
                      <p className="truncate text-xs text-muted-foreground">{application.applicantEmail ?? '—'}</p>
                    </td>
                    <td className="max-w-40 px-3 py-2">
                      <p className="truncate font-medium">{application.posterName ?? 'Unknown client'}</p>
                      <p className="truncate text-xs text-muted-foreground">{application.posterEmail ?? '—'}</p>
                    </td>
                    <td className="px-3 py-2 text-right font-semibold">{rate}</td>
                    <td className="px-3 py-2"><AdminApplicationStatusBadge status={application.status} /></td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {appliedAt || 'Date unavailable'}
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
    </div>
  )
}
