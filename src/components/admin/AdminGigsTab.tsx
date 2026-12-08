import { useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { MapPin, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LocationSelect } from '@/components/ui/location-select'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE, describeAdminDateRange, getAdminDateRangeBounds } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE, describeAdminTimeRange, filterAdminRecordsByTime, getAdminTimeRangeBounds } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import { JobStatusBadge } from '@/components/badges'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useAdminGigDetail, useAdminGigs } from '@/hooks/use-admin-api'
import { cn } from '@/lib/utils'
import { excelDate, exportAdminXlsx } from '@/lib/admin-xlsx'
import {
  APPLICATION_STATUS_LABELS,
  CATEGORY_LABELS,
  COMPENSATION_TYPE_LABELS,
  formatPay,
  formatSchedule,
  JOB_STATUS_LABELS,
  PAYMENT_LABELS,
  TIMING_LABELS,
  TRICYCLE_MODE_LABELS,
} from '@/lib/format'
import { api } from '@/services/api'
import { formatManilaDateTime } from '@/lib/date-time'
import type { AdminGigDTO, JobStatus } from '@/types'
import { EmptyState, Loading, Pagination, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20
function formatAdminTimestamp(value: string | null | undefined) {
  if (!value) return 'Unavailable'
  return formatManilaDateTime(value, { dateStyle: 'medium', timeStyle: 'short' }) || 'Unavailable'
}

function GigSchedule({ gig }: { gig: AdminGigDTO }) {
  const label = gig.timing === 'SCHEDULED'
    ? `${TIMING_LABELS.SCHEDULED}${gig.scheduledAt ? ` · ${formatSchedule(gig)}` : ''}`
    : TIMING_LABELS[gig.timing]

  return (
    <p className="flex min-w-0 items-start gap-1.5 text-xs">
      <span className="shrink-0 pt-1 text-muted-foreground">When:</span>
      <span
        className={cn(
          'min-w-0 max-w-full break-words rounded-full border px-2 py-1 font-medium leading-tight',
          gig.timing === 'URGENT'
            ? 'border-warning-border bg-warning-soft text-warning-ink'
            : 'border-border bg-secondary/60 text-muted-foreground',
        )}
      >
        {label}
      </span>
    </p>
  )
}

export type AdminGigsFilterState = {
  q: string
  status: 'ALL' | JobStatus
  barangay: string
  city: string
  schedule: 'ALL' | 'URGENT_TODAY' | 'SCHEDULED' | 'FLEXIBLE'
}

export function AdminGigsTab({
  filters,
  onFiltersChange,
}: {
  filters: AdminGigsFilterState
  onFiltersChange: Dispatch<SetStateAction<AdminGigsFilterState>>
}) {
  const { mutate } = useSWRConfig()
  const [page, setPage] = useState(0)
  const [dateRange, setDateRange] = useState(DEFAULT_ADMIN_DATE_RANGE)
  const [timeRange, setTimeRange] = useState(DEFAULT_ADMIN_TIME_RANGE)
  const [draftFilters, setDraftFilters] = useState(filters)
  const [draftDateRange, setDraftDateRange] = useState(dateRange)
  const [draftTimeRange, setDraftTimeRange] = useState(timeRange)
  const [cancelTarget, setCancelTarget] = useState<AdminGigDTO | null>(null)
  const [selectedGig, setSelectedGig] = useState<AdminGigDTO | null>(null)
  const detailContainerRef = useRef<HTMLDivElement>(null)
  const [cancelling, setCancelling] = useState(false)
  const debouncedQ = useDebouncedValue(filters.q)
  const debouncedBarangay = useDebouncedValue(filters.barangay)
  const debouncedCity = useDebouncedValue(filters.city)
  const dateBounds = useMemo(() => getAdminDateRangeBounds(dateRange), [dateRange])
  const timeBounds = useMemo(() => getAdminTimeRangeBounds(timeRange), [timeRange])
  const activeFilterCount =
    Number(filters.status !== 'ALL') +
    Number(filters.schedule !== 'ALL') +
    Number(Boolean(filters.barangay || filters.city)) +
    Number(dateRange.preset !== 'ALL_TIME') +
    Number(timeRange.preset !== 'ALL_DAY')

  const params = useMemo(
    () => ({
      q: debouncedQ.trim() || undefined,
      status: filters.status === 'ALL' ? undefined : filters.status,
      urgentToday: filters.schedule === 'URGENT_TODAY',
      scheduled: filters.schedule === 'SCHEDULED',
      flexible: filters.schedule === 'FLEXIBLE',
      barangay: debouncedBarangay.trim() || undefined,
      city: debouncedCity.trim() || undefined,
      ...dateBounds,
      ...timeBounds,
      page,
      size: PAGE_SIZE,
    }),
    [debouncedQ, filters.status, filters.schedule, debouncedBarangay, debouncedCity, dateBounds.startDate, dateBounds.endDate, timeBounds.timeStartSeconds, timeBounds.timeEndSeconds, timeBounds.timeEndInclusive, page],
  )

  const { data, error, isLoading, mutate: mutateGigs } = useAdminGigs(params)
  const selectedGigId = selectedGig?.id ?? null
  const {
    data: selectedGigDetails,
    isLoading: isDetailLoading,
    error: detailError,
    mutate: mutateGigDetail,
  } = useAdminGigDetail(selectedGigId)
  const detailGig = selectedGig ? selectedGigDetails ?? selectedGig : null

  useEffect(() => {
    if (selectedGigId === null) return
    const frame = window.requestAnimationFrame(() => {
      if (detailContainerRef.current) detailContainerRef.current.scrollTop = 0
    })
    return () => window.cancelAnimationFrame(frame)
  }, [selectedGigId])

  useEffect(() => {
    setPage(0)
  }, [filters, dateRange, timeRange])

  function setFilter<K extends keyof AdminGigsFilterState>(key: K, value: AdminGigsFilterState[K]) {
    setDraftFilters((current) => ({ ...current, [key]: value }))
  }

  function setLocation(value: string) {
    const [barangay = '', city = ''] = value ? value.split('|') : []
    setDraftFilters((current) => ({ ...current, barangay, city }))
  }

  function openFilters() {
    setDraftFilters(filters)
    setDraftDateRange(dateRange)
    setDraftTimeRange({ ...timeRange })
  }

  function resetDraftFilters() {
    setDraftFilters({ ...filters, status: 'ALL', schedule: 'ALL', barangay: '', city: '' })
    setDraftDateRange(DEFAULT_ADMIN_DATE_RANGE)
    setDraftTimeRange({ ...DEFAULT_ADMIN_TIME_RANGE })
  }

  function applyDraftFilters() {
    onFiltersChange(draftFilters)
    setDateRange(draftDateRange)
    setTimeRange(draftTimeRange)
    setPage(0)
  }

  async function confirmCancel() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const cancelledGig = await api.admin.cancelGig(cancelTarget.id)
      if (selectedGig?.id === cancelledGig.id) {
        setSelectedGig(cancelledGig)
        void mutateGigDetail(cancelledGig, { revalidate: false }).catch((error: unknown) => {
          toast.error('Gig cancelled, but the detail view could not refresh', {
            description: error instanceof Error ? error.message : 'Close and reopen the gig details.',
          })
        })
      }
      setCancelTarget(null)
      toast.success('Gig cancelled', { description: `Gig #${cancelTarget.id} has been cancelled by an admin.` })
      void Promise.all([mutateGigs(), mutate('/admin/overview')]).catch((error: unknown) => {
        toast.error('Gig cancelled, but the admin data could not refresh', {
          description: error instanceof Error ? error.message : 'Refresh the page to see the latest data.',
        })
      })
    } catch (e) {
      toast.error('Could not cancel gig', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setCancelling(false)
    }
  }

  const rows = data?.content ?? []
  const exportReport = () => exportAdminXlsx<AdminGigDTO>({
    reportName: 'Admin Gigs Report',
    fileName: 'kanto-jobs-gigs',
    filters: [
      ['Search', debouncedQ.trim() || 'Any'],
      ['Status', filters.status === 'ALL' ? 'All statuses' : JOB_STATUS_LABELS[filters.status]],
      ['Schedule', filters.schedule === 'ALL' ? 'All schedules' : filters.schedule === 'URGENT_TODAY' ? TIMING_LABELS.URGENT : TIMING_LABELS[filters.schedule]],
      ['Location', filters.barangay && filters.city ? `${filters.barangay}, ${filters.city}` : 'All locations'],
      ['Date range', describeAdminDateRange(dateRange)],
      ['Time of day', describeAdminTimeRange(timeRange)],
    ],
    columns: [
      { header: 'Gig ID', key: 'id', width: 14, value: (gig) => gig.id },
      { header: 'Title', key: 'title', width: 34, value: (gig) => gig.title },
      { header: 'Description', key: 'description', width: 56, value: (gig) => gig.description },
      { header: 'Source type', key: 'sourceType', width: 18, value: (gig) => gig.sourceType ?? 'STANDARD' },
      { header: 'Visibility', key: 'visibility', width: 16, value: (gig) => gig.visibility ?? 'PUBLIC' },
      { header: 'Target provider ID', key: 'targetProviderId', width: 20, value: (gig) => gig.targetProviderId ?? '' },
      { header: 'Status', key: 'status', width: 18, value: (gig) => JOB_STATUS_LABELS[gig.status] },
      { header: 'Schedule', key: 'timing', width: 20, value: (gig) => TIMING_LABELS[gig.timing] },
      { header: 'Scheduled at', key: 'scheduledAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.scheduledAt) },
      { header: 'Location', key: 'location', width: 30, value: (gig) => `${gig.barangay}${gig.city ? `, ${gig.city}` : ''}` },
      { header: 'Budget (₱)', key: 'amount', width: 16, numFmt: '₱#,##0.00', value: (gig) => gig.amount },
      { header: 'Compensation type', key: 'compensationType', width: 22, value: (gig) => COMPENSATION_TYPE_LABELS[gig.compensationType] ?? gig.compensationType ?? '—' },
      { header: 'Poster', key: 'posterName', width: 26, value: (gig) => gig.posterName ?? '' },
      { header: 'Poster email', key: 'posterEmail', width: 32, value: (gig) => gig.posterEmail ?? '' },
      { header: 'Applicants', key: 'applicantCount', width: 14, value: (gig) => gig.applicantCount ?? 0 },
      { header: 'Created at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.createdAt) },
      { header: 'Updated at', key: 'updatedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.updatedAt) },
    ],
    loadPage: (exportPage, size) => api.admin.gigs({
      ...params,
      q: debouncedQ.trim() || undefined,
      page: exportPage,
      size,
    }),
    filterRows: (gigs) => filterAdminRecordsByTime(gigs, timeRange, (gig) => gig.createdAt),
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-28 shrink-0 flex-col justify-center gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={filters.q}
            onChange={(event) => {
              onFiltersChange((current) => ({ ...current, q: event.target.value }))
              setPage(0)
            }}
            placeholder="Search title, description, or poster"
            className="h-11 min-w-0 pl-8"
            aria-label="Search gigs by title, description, or poster"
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
                  value={draftFilters.status}
                  onValueChange={(value) => setFilter('status', (value as 'ALL' | JobStatus) ?? 'ALL')}
                >
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.status !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.status === 'ALL' ? 'All statuses' : JOB_STATUS_LABELS[draftFilters.status]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="OPEN">Open</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>When?</Label>
                <Select
                  value={draftFilters.schedule}
                  onValueChange={(value) => setFilter('schedule', (value as AdminGigsFilterState['schedule']) ?? 'ALL')}
                >
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.schedule !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.schedule === 'URGENT_TODAY'
                        ? TIMING_LABELS.URGENT
                        : draftFilters.schedule === 'ALL'
                          ? 'All schedules'
                          : TIMING_LABELS[draftFilters.schedule]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All schedules</SelectItem>
                    <SelectItem value="URGENT_TODAY">{TIMING_LABELS.URGENT}</SelectItem>
                    <SelectItem value="SCHEDULED">{TIMING_LABELS.SCHEDULED}</SelectItem>
                    <SelectItem value="FLEXIBLE">{TIMING_LABELS.FLEXIBLE}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Barangay / City</Label>
                <LocationSelect
                  value={draftFilters.barangay && draftFilters.city ? `${draftFilters.barangay}|${draftFilters.city}` : ''}
                  onValueChange={setLocation}
                  includeAll
                  allLabel="All locations"
                  ariaLabel="Filter by barangay and city"
                  className={cn(
                    'h-10 w-full min-w-0 rounded-2xl px-3',
                    (draftFilters.barangay || draftFilters.city) && 'border-primary/40 bg-primary/5',
                  )}
                />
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
        <Loading label="Loading gigs" />
      ) : error ? (
        <EmptyState
          title="Could not load gigs"
          body={error instanceof Error ? error.message : 'Please try again in a moment.'}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No gigs found" body="Try adjusting your filters." />
      ) : (
        <>
          <ul className="flex flex-col gap-3 px-4 md:hidden">
            {rows.map((gig) => {
              const canCancel = gig.status === 'OPEN' || gig.status === 'IN_PROGRESS'
              return (
                <li
                  key={gig.id}
                  className="group relative isolate min-w-0 cursor-pointer space-y-2.5 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-primary/5 active:scale-[.99]"
                >
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`Open details for gig ${gig.id}: ${gig.title}`}
                    onClick={() => setSelectedGig(gig)}
                    className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  />
                  <div className="pointer-events-none relative z-10 space-y-2.5">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-2">
                        <span className="shrink-0 pt-0.5 text-xs font-medium text-muted-foreground tabular-nums">#{gig.id}</span>
                        <h2 className="min-w-0 break-words text-sm font-bold leading-snug">{gig.title}</h2>
                      </div>
                      <JobStatusBadge status={gig.status} />
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <p className="truncate font-medium">{gig.posterName ?? 'Unknown poster'}</p>
                      <p className="text-[10px] font-semibold text-muted-foreground">
                        {(gig.sourceType ?? 'STANDARD') === 'MERCHANT' ? 'Merchant order' : (gig.sourceType ?? 'STANDARD') === 'SERVICE' ? 'Service booking' : 'Standard gig'}
                        {' · '}
                        {(gig.visibility ?? 'PUBLIC') === 'DIRECT' ? `Direct · Provider #${gig.targetProviderId ?? '—'}` : 'Public'}
                      </p>
                      <p className="flex min-w-0 items-center gap-1 text-muted-foreground">
                        <MapPin className="size-3 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 break-words">{gig.barangay}{gig.city ? `, ${gig.city}` : ''}</span>
                      </p>
                      <GigSchedule gig={gig} />
                      <p className="font-bold text-success-ink">
                        Budget: {formatPay(gig.amount, gig.compensationType)}
                      </p>
                    </div>
                    <div className="pointer-events-auto flex items-center justify-between gap-2 border-t border-border pt-2.5">
                      <span className="text-xs text-muted-foreground">
                        {gig.applicantCount ?? 0} applicant{gig.applicantCount === 1 ? '' : 's'}
                      </span>
                      {canCancel ? (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={(event) => {
                            event.stopPropagation()
                            setCancelTarget(gig)
                          }}
                        >
                          Cancel Gig
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">ID</th>
                  <th className="px-3 py-2 text-left font-semibold">Title / Poster</th>
                  <th className="px-3 py-2 text-left font-semibold">Status</th>
                  <th className="px-3 py-2 text-left font-semibold">Location</th>
                  <th className="px-3 py-2 text-right font-semibold">Apps</th>
                  <th className="px-3 py-2 text-right font-semibold">Amount</th>
                  <th className="px-3 py-2 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((gig) => {
                  const canCancel = gig.status === 'OPEN' || gig.status === 'IN_PROGRESS'
                  return (
                    <tr
                      key={gig.id}
                      onClick={() => setSelectedGig(gig)}
                      className="cursor-pointer transition-colors hover:bg-primary/5"
                    >
                      <td className="px-3 py-2 text-muted-foreground tabular-nums">#{gig.id}</td>
                      <td className="px-3 py-2">
                        <p className="font-semibold leading-snug">{gig.title}</p>
                        <p className="text-xs text-muted-foreground">{gig.posterName ?? 'Unknown'}</p>
                        <p className="text-[10px] font-semibold text-muted-foreground">
                          {(gig.sourceType ?? 'STANDARD') === 'MERCHANT' ? 'Merchant order' : (gig.sourceType ?? 'STANDARD') === 'SERVICE' ? 'Service booking' : 'Standard gig'}
                          {' · '}
                          {(gig.visibility ?? 'PUBLIC') === 'DIRECT' ? `Direct · Provider #${gig.targetProviderId ?? '—'}` : 'Public'}
                        </p>
                        <GigSchedule gig={gig} />
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelectedGig(gig)
                          }}
                          className="mt-1 text-xs font-semibold text-[var(--accent-ink)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          View details
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <JobStatusBadge status={gig.status} />
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="size-3 shrink-0" aria-hidden="true" />
                          {gig.barangay}
                          {gig.city ? `, ${gig.city}` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{gig.applicantCount ?? 0}</td>
                      <td className="px-3 py-2 text-right font-bold text-success-ink">
                        {formatPay(gig.amount, gig.compensationType)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {canCancel ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation()
                              setCancelTarget(gig)
                            }}
                          >
                            Cancel Gig
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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

      <Dialog
        open={selectedGig !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedGig(null)
        }}
      >
        {detailGig ? (
          <DialogContent
            showCloseButton={false}
            className="fixed inset-0 left-0 top-0 z-50 flex h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 items-start justify-center overflow-y-auto rounded-none border-0 bg-transparent px-3 py-4 text-popover-foreground shadow-none outline-none sm:max-w-none"
          >
            <div
              ref={detailContainerRef}
              className="relative my-0 max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border/80 bg-popover p-5 text-sm text-popover-foreground shadow-2xl shadow-slate-950/10 sm:p-6"
            >
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close gig details"
                    className="absolute right-3 top-3 rounded-full"
                  />
                }
              >
                <X className="size-4" aria-hidden="true" />
              </DialogClose>
              <div className="space-y-4">
                <DialogHeader>
              <div className="flex items-center gap-2 pr-10">
                <span className="text-xs font-semibold text-muted-foreground">Gig #{detailGig.id}</span>
                <JobStatusBadge status={detailGig.status} />
              </div>
              <DialogTitle className="break-words pr-10">{detailGig.title}</DialogTitle>
              <DialogDescription>Gig details and moderation context.</DialogDescription>
              <GigSchedule gig={detailGig} />
            </DialogHeader>

            {isDetailLoading ? (
              <p className="text-xs text-muted-foreground" role="status">Loading moderation details…</p>
            ) : null}
            {detailError ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs" role="alert">
                <span>
                  Could not load additional moderation details
                  {detailError instanceof Error ? `: ${detailError.message}` : '.'}
                </span>
                <Button type="button" variant="outline" size="sm" onClick={() => void mutateGigDetail()}>
                  Retry
                </Button>
              </div>
            ) : null}

            <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
              <h3 className="text-sm font-bold">Description</h3>
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                {detailGig.description || 'No description provided.'}
              </p>
            </section>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <section className="space-y-1.5 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Budget</h3>
                <p className="text-lg font-extrabold text-success-ink">
                  {formatPay(detailGig.amount, detailGig.compensationType)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {COMPENSATION_TYPE_LABELS[detailGig.compensationType] ?? detailGig.compensationType ?? '—'}
                </p>
              </section>
              <section className="space-y-1.5 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Location</h3>
                <p className="break-words text-sm font-medium">
                  {detailGig.barangay}{detailGig.city ? `, ${detailGig.city}` : ''}
                </p>
                {detailGig.landmark ? (
                  <p className="break-words text-xs text-muted-foreground">Landmark: {detailGig.landmark}</p>
                ) : null}
              </section>
              <section className="space-y-1.5 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Work details</h3>
                <p className="text-xs font-semibold text-[var(--accent-ink)]">
                  {(detailGig.sourceType ?? 'STANDARD') === 'MERCHANT' ? 'Merchant order' : (detailGig.sourceType ?? 'STANDARD') === 'SERVICE' ? 'Service booking' : 'Standard gig'}
                  {' · '}
                  {(detailGig.visibility ?? 'PUBLIC') === 'DIRECT' ? `Direct to provider #${detailGig.targetProviderId ?? '—'}` : 'Public'}
                </p>
                <p className="text-sm">
                  {detailGig.tricycleMode
                    ? (TRICYCLE_MODE_LABELS[detailGig.tricycleMode] ?? detailGig.tricycleMode)
                    : (CATEGORY_LABELS[detailGig.category] ?? detailGig.category)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Duration: {detailGig.estimatedDuration || 'Not specified'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Payment: {(detailGig.paymentMethods ?? []).map((method) => PAYMENT_LABELS[method]).join(', ') || 'Not specified'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Negotiable: {detailGig.isNegotiable ? 'Yes' : 'No'}
                </p>
              </section>
              {(detailGig.orderItems?.length ?? 0) > 0 ? (
                <section className="space-y-2 rounded-2xl border border-border bg-card p-4 sm:col-span-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {detailGig.sourceType === 'SERVICE' ? 'Selected service packages' : 'Catalog order items'}
                  </h3>
                  <ul className="space-y-1 text-sm">
                    {detailGig.orderItems?.map((item) => (
                      <li key={item.productId} className="flex justify-between gap-2">
                        <span>{item.quantity} × {item.productName}{item.notes ? ` — ${item.notes}` : ''}</span>
                        <span className="shrink-0">₱{(item.quantity * item.unitPrice).toFixed(2)}</span>
                      </li>
                    ))}
                  </ul>
                  {detailGig.sourceType === 'MERCHANT' ? (
                    <p className="border-t border-border pt-2 text-xs">
                      Estimated item subtotal ₱{(detailGig.itemSubtotal ?? 0).toFixed(2)} · runner fee offered ₱{(detailGig.serviceFee ?? detailGig.amount).toFixed(2)}
                    </p>
                  ) : null}
                </section>
              ) : null}
              <section className="space-y-1.5 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Applicants</h3>
                <p className="text-lg font-extrabold tabular-nums">{detailGig.applicantCount ?? 0}</p>
                <p className="text-xs text-muted-foreground">applications received</p>
              </section>
            </div>

            {detailGig.images?.length ? (
              <section className="space-y-2">
                <h3 className="text-sm font-bold">Gig photos</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {detailGig.images.map((image, index) => (
                    <img
                      key={`${image}-${index}`}
                      src={image}
                      alt={`Gig photo ${index + 1}`}
                      className="aspect-square w-full rounded-xl border border-border object-cover"
                    />
                  ))}
                </div>
              </section>
            ) : null}

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <section className="min-w-0 space-y-2 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-sm font-bold">Poster / Client</h3>
                <p className="break-words text-sm font-medium">{detailGig.posterName ?? detailGig.poster?.fullName ?? 'Unknown poster'}</p>
                <dl className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex flex-wrap gap-1">
                    <dt>Email:</dt><dd className="break-all">{detailGig.posterEmail ?? 'Unavailable'}</dd>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <dt>Phone:</dt><dd>{detailGig.posterPhone ?? (isDetailLoading ? 'Loading…' : 'Unavailable')}</dd>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <dt>Account:</dt>
                    <dd>
                      {detailGig.posterEnabled == null
                        ? isDetailLoading ? 'Loading…' : 'Unavailable'
                        : detailGig.posterEnabled ? 'Active' : 'Suspended'}
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="min-w-0 space-y-2 rounded-2xl border border-border bg-card p-4">
                <h3 className="text-sm font-bold">Assigned gigster</h3>
                {detailGig.assignedGigsterName ? (
                  <>
                    <p className="break-words text-sm font-medium">{detailGig.assignedGigsterName}</p>
                    <dl className="space-y-1 text-xs text-muted-foreground">
                      <div className="flex flex-wrap gap-1">
                        <dt>Email:</dt><dd className="break-all">{detailGig.assignedGigsterEmail ?? 'Unavailable'}</dd>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        <dt>Phone:</dt><dd>{detailGig.assignedGigsterPhone ?? 'Unavailable'}</dd>
                      </div>
                    </dl>
                    {detailGig.assignedApplicationStatus ? (
                      <span className="inline-flex rounded-full bg-secondary px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                        {APPLICATION_STATUS_LABELS[detailGig.assignedApplicationStatus]}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {isDetailLoading
                      ? 'Loading assignment details…'
                      : detailError
                        ? 'Assignment details could not be loaded.'
                        : detailGig.applicantCount
                          ? 'No gigster has been assigned.'
                          : 'No applicants yet.'}
                  </p>
                )}
              </section>
            </div>

            <section className="space-y-2 rounded-2xl border border-border bg-card p-4">
              <h3 className="text-sm font-bold">Timestamps</h3>
              <dl className="grid min-w-0 gap-2 text-xs sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="break-words font-medium">{formatAdminTimestamp(detailGig.createdAt)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">Updated</dt>
                  <dd className="break-words font-medium">{formatAdminTimestamp(detailGig.updatedAt)}</dd>
                </div>
                {detailGig.scheduledAt ? (
                  <div className="min-w-0">
                    <dt className="text-muted-foreground">Scheduled for</dt>
                    <dd className="break-words font-medium">{formatSchedule(detailGig)}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setSelectedGig(null)}>
                Close
              </Button>
              {detailGig.status === 'OPEN' || detailGig.status === 'IN_PROGRESS' ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={(event) => {
                    event.stopPropagation()
                    setCancelTarget(detailGig)
                  }}
                >
                  Cancel Gig
                </Button>
              ) : null}
            </div>
              </div>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={cancelTarget != null}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        intent="destructive"
        title="Cancel this gig?"
        description={
          cancelTarget
            ? `"${cancelTarget.title}" (#${cancelTarget.id}) will be marked as cancelled. This cannot be undone.`
            : undefined
        }
        confirmLabel="Yes, cancel gig"
        cancelLabel="Keep gig"
        loading={cancelling}
        onConfirm={confirmCancel}
      />
    </div>
  )
}