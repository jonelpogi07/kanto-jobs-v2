import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, MapPin } from 'lucide-react'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import { useAdminOverview } from '@/hooks/use-admin-api'
import { APPLICATION_STATUS_LABELS, formatPeso } from '@/lib/format'
import { exportAdminOverviewReport, loadAdminOverviewReportData } from '@/lib/admin-overview-report'
import { cn } from '@/lib/utils'
import type {
  AdminGigsShortcut,
  AdminOverviewDTO,
  AdminUsersShortcut,
  ApplicationStatus,
  BarangayStatsDTO,
  ReportStatus,
} from '@/types'
import { EmptyState, Loading, StatCard } from './admin-shared'

type SortKey = 'userCount' | 'gigCount' | 'completedGigCount'

type AdminOverviewTabProps = {
  onSelectUsersFilter: (shortcut: AdminUsersShortcut) => void
  onSelectGigsFilter: (shortcut: AdminGigsShortcut) => void
  onSelectApplicationStatus: (status: ApplicationStatus) => void
  onSelectReportStatus: (status: ReportStatus) => void
}

const APPLICATION_STATUS_CARD_STYLES: Record<ApplicationStatus, string> = {
  INVITED: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-300',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200',
  SCREENING: 'border-primary/20 bg-primary-soft text-[var(--accent-ink)]',
  ACCEPTED: 'border-success/20 bg-success-soft text-emerald-800 dark:text-emerald-300',
  REJECTED: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/40 dark:bg-red-900/20 dark:text-red-300',
  CANCELLED: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300',
}

export function AdminOverviewTab({
  onSelectUsersFilter,
  onSelectGigsFilter,
  onSelectApplicationStatus,
  onSelectReportStatus,
}: AdminOverviewTabProps) {
  const { data: allTimeData, isLoading: allTimeLoading, error: allTimeError } = useAdminOverview()
  const [dateRange, setDateRange] = useState(DEFAULT_ADMIN_DATE_RANGE)
  const [timeRange, setTimeRange] = useState(DEFAULT_ADMIN_TIME_RANGE)
  const [draftDateRange, setDraftDateRange] = useState(dateRange)
  const [draftTimeRange, setDraftTimeRange] = useState(timeRange)
  const [filteredData, setFilteredData] = useState<AdminOverviewDTO | null>(null)
  const [filteredLoading, setFilteredLoading] = useState(false)
  const [filteredError, setFilteredError] = useState<Error | null>(null)
  const [sortKey, setSortKey] = useState<SortKey>('userCount')
  const [sortAsc, setSortAsc] = useState(false)
  const isAllTime = dateRange.preset === 'ALL_TIME' && timeRange.preset === 'ALL_DAY'
  const data = isAllTime ? allTimeData : filteredData
  const isLoading = isAllTime ? allTimeLoading : filteredLoading
  const error = isAllTime ? allTimeError : filteredError
  const activeFilterCount =
    Number(dateRange.preset !== 'ALL_TIME') +
    Number(timeRange.preset !== 'ALL_DAY')

  useEffect(() => {
    if (dateRange.preset === 'ALL_TIME' && timeRange.preset === 'ALL_DAY') {
      setFilteredData(null)
      setFilteredError(null)
      setFilteredLoading(false)
      return
    }

    let active = true
    setFilteredData(null)
    setFilteredError(null)
    setFilteredLoading(true)
    loadAdminOverviewReportData(dateRange, timeRange)
      .then((reportData) => {
        if (active) setFilteredData(reportData.overview)
      })
      .catch((cause: unknown) => {
        if (active) {
          setFilteredError(cause instanceof Error ? cause : new Error('Could not load filtered overview data.'))
        }
      })
      .finally(() => {
        if (active) setFilteredLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    dateRange.preset,
    dateRange.startDate,
    dateRange.endDate,
    timeRange.preset,
    timeRange.startTime,
    timeRange.endTime,
  ])

  function openFilters() {
    setDraftDateRange({ ...dateRange })
    setDraftTimeRange({ ...timeRange })
  }

  function resetDraftFilters() {
    setDraftDateRange({ ...DEFAULT_ADMIN_DATE_RANGE })
    setDraftTimeRange({ ...DEFAULT_ADMIN_TIME_RANGE })
  }

  function applyDraftFilters() {
    setDateRange(draftDateRange)
    setTimeRange(draftTimeRange)
  }

  const barangays = useMemo(() => {
    const rows = [...(data?.topBarangays ?? [])]
    rows.sort((a, b) => {
      const diff = (a[sortKey] ?? 0) - (b[sortKey] ?? 0)
      return sortAsc ? diff : -diff
    })
    return rows
  }, [data, sortKey, sortAsc])

  if (isLoading && !data) return <Loading label="Loading overview" />
  if (error) return <EmptyState title="Could not load overview" body={error.message || 'Please try again in a moment.'} />
  if (!data) return null

  const appsByStatus = data.applicationsByStatus ?? {}

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortAsc((v) => !v)
    } else {
      setSortKey(key)
      setSortAsc(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 px-4 pb-4">
      <div className="flex shrink-0 w-full min-w-0 items-center gap-2 pt-3">
        <GenerateReportButton
          className="min-w-0 flex-1"
          onGenerate={() => exportAdminOverviewReport(dateRange, timeRange)}
        />
        <AdminFiltersSheet
          activeCount={activeFilterCount}
          onOpen={openFilters}
          onReset={resetDraftFilters}
          onApply={applyDraftFilters}
          applyLabel={draftTimeRange.preset === 'CUSTOM_TIME' ? 'Save Filter' : 'Apply'}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Date range</span>
              <AdminDateRangeFilter value={draftDateRange} onChange={setDraftDateRange} />
            </div>
            <AdminTimeRangeFilter value={draftTimeRange} onChange={setDraftTimeRange} />
          </div>
        </AdminFiltersSheet>
      </div>
      <section className="flex flex-col gap-2">
        <SectionTitle>Users</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          <ClickableStatCard label="Total" value={data.totalUsers} tone="primary" onClick={() => onSelectUsersFilter('TOTAL')} />
          <ClickableStatCard label="Active" value={data.activeUsers} tone="success" onClick={() => onSelectUsersFilter('ACTIVE')} />
          <ClickableStatCard
            label="Suspended"
            value={data.suspendedUsers}
            tone={data.suspendedUsers > 0 ? 'danger' : 'default'}
            onClick={() => onSelectUsersFilter('SUSPENDED')}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ClickableStatCard label="Clients" value={data.totalClients} onClick={() => onSelectUsersFilter('CLIENTS')} />
          <ClickableStatCard label="Gigsters" value={data.totalGigsters} onClick={() => onSelectUsersFilter('GIGSTERS')} />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Gigs</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          <ClickableStatCard label="Total" value={data.totalGigs} tone="primary" onClick={() => onSelectGigsFilter('TOTAL')} />
          <ClickableStatCard label="Open" value={data.openGigs} onClick={() => onSelectGigsFilter('OPEN')} />
          <ClickableStatCard
            label="Urgent Today"
            value={data.urgentGigsToday}
            tone="warning"
            onClick={() => onSelectGigsFilter('URGENT_TODAY')}
          />
          <ClickableStatCard
            label="In Progress"
            value={data.inProgressGigs}
            tone="primary"
            onClick={() => onSelectGigsFilter('IN_PROGRESS')}
          />
          <ClickableStatCard label="Completed" value={data.completedGigs} tone="success" onClick={() => onSelectGigsFilter('COMPLETED')} />
          <ClickableStatCard label="Cancelled" value={data.cancelledGigs} onClick={() => onSelectGigsFilter('CANCELLED')} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Merchant orders" value={data.merchantGigs} />
          <StatCard label="Service bookings" value={data.serviceGigs} />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Partners &amp; Catalog</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatCard label="Merchants" value={data.totalMerchants} tone="primary" />
          <StatCard label="Active merchants" value={data.activeMerchants} tone="success" />
          <StatCard label="Open stores" value={data.openMerchants} />
          <StatCard
            label="Merchants pending review"
            value={data.pendingMerchants}
            tone={data.pendingMerchants > 0 ? 'warning' : 'default'}
          />
          <StatCard label="Services" value={data.totalServiceProviders} tone="primary" />
          <StatCard label="Active providers" value={data.activeServiceProviders} tone="success" />
          <StatCard label="Verified providers" value={data.verifiedServiceProviders} />
          <StatCard
            label="Providers pending review"
            value={data.pendingServiceProviders}
            tone={data.pendingServiceProviders > 0 ? 'warning' : 'default'}
          />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Applications ({data.totalApplications})</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Object.keys(APPLICATION_STATUS_LABELS) as ApplicationStatus[]).map((status) => (
            <button
              type="button"
              key={status}
              aria-label={`Filter applications by ${APPLICATION_STATUS_LABELS[status].toLowerCase()}`}
              onClick={() => onSelectApplicationStatus(status)}
              className={cn(
                'flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-2xl border p-3 text-left outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                APPLICATION_STATUS_CARD_STYLES[status],
              )}
            >
              <span className="truncate text-[11px] font-semibold uppercase tracking-wide opacity-80">
                {APPLICATION_STATUS_LABELS[status]}
              </span>
              <span className="text-xl font-extrabold leading-tight">{appsByStatus[status] ?? 0}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Financial &amp; Disputes</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <ClickableStatCard
            label="GigCoins in Circulation"
            value={data.totalGigCoinsInCirculation}
            tone="warning"
            onClick={() => onSelectUsersFilter('GIGCOINS')}
          />
          <ClickableStatCard
            label="Completed Value"
            value={formatPeso(data.totalCompletedGigValuePhp)}
            tone="success"
            onClick={() => onSelectGigsFilter('COMPLETED')}
          />
          <ClickableStatCard
            label="Open Reports"
            value={data.openReportsCount}
            tone={data.openReportsCount > 0 ? 'danger' : 'default'}
            onClick={() => onSelectReportStatus('PENDING')}
          />
          <ClickableStatCard
            label="Pending Appeals"
            value={data.pendingAppealsCount}
            tone={data.pendingAppealsCount > 0 ? 'warning' : 'default'}
            onClick={() => onSelectReportStatus('APPEALED')}
          />
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Top Barangays</SectionTitle>
        {barangays.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No location data yet.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between gap-2 bg-secondary/60 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <span className="min-w-0 truncate">Location</span>
              <div className="grid shrink-0 grid-cols-3 gap-1">
                <SortHeader label="Users" active={sortKey === 'userCount'} asc={sortAsc} onClick={() => toggleSort('userCount')} />
                <SortHeader label="Gigs" active={sortKey === 'gigCount'} asc={sortAsc} onClick={() => toggleSort('gigCount')} />
                <SortHeader label="Done" active={sortKey === 'completedGigCount'} asc={sortAsc} onClick={() => toggleSort('completedGigCount')} />
              </div>
            </div>
            <div className="divide-y divide-border">
              {barangays.map((b) => (
                <BarangayRow key={`${b.barangay}|${b.city}`} row={b} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function ClickableStatCard({
  label,
  value,
  tone,
  onClick,
}: {
  label: string
  value: number | string
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={`Filter by ${label.toLowerCase()}`}
      onClick={onClick}
      className="block min-w-0 cursor-pointer rounded-xl text-left outline-none transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <StatCard label={label} value={value} tone={tone} />
    </button>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{children}</h2>
}

function SortHeader({
  label,
  active,
  asc,
  onClick,
}: {
  label: string
  active: boolean
  asc: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('inline-flex items-center justify-end gap-0.5 whitespace-nowrap hover:text-foreground', active && 'text-foreground')}
    >
      {label}
      {active ? asc ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" /> : null}
    </button>
  )
}

function BarangayRow({ row }: { row: BarangayStatsDTO }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2.5">
      <span className="flex min-w-0 items-center gap-1 font-medium">
        <MapPin className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate text-xs">
          {row.barangay}
          {row.city ? <span className="text-muted-foreground">, {row.city}</span> : null}
        </span>
      </span>
      <div className="flex shrink-0 items-center gap-1">
        <CountPill count={row.userCount} label="users" />
        <CountPill count={row.gigCount} label="gigs" />
        <CountPill count={row.completedGigCount} label="done" />
      </div>
    </div>
  )
}

function CountPill({ count, label }: { count: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-secondary px-1.5 py-1 text-[10px] font-medium tabular-nums text-muted-foreground">
      <span>{count}</span>
      <span>{label}</span>
    </span>
  )
}