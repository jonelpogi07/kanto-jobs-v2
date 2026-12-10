import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, CheckCircle2, ChevronDown, MapPin, AlertCircle } from 'lucide-react'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import { useAdminOverview } from '@/hooks/use-admin-api'
import { APPLICATION_STATUS_LABELS, formatPeso, STAY_STATUS_LABELS } from '@/lib/format'
import { exportAdminOverviewReport, loadAdminOverviewReportData } from '@/lib/admin-overview-report'
import { cn } from '@/lib/utils'
import type {
  AdminGigsShortcut,
  AdminOverviewDTO,
  AdminUsersShortcut,
  ApplicationStatus,
  BarangayStatsDTO,
  ReportStatus,
  StayStatus,
} from '@/types'
import { EmptyState, Loading } from './admin-shared'

type SortKey = 'userCount' | 'gigCount' | 'completedGigCount'

type AdminOverviewTabProps = {
  onSelectUsersFilter: (shortcut: AdminUsersShortcut) => void
  onSelectGigsFilter: (shortcut: AdminGigsShortcut) => void
  onSelectApplicationStatus: (status: ApplicationStatus) => void
  onSelectReportStatus: (status: ReportStatus) => void
  onSelectTricycle: () => void
}

export function AdminOverviewTab({
  onSelectUsersFilter,
  onSelectGigsFilter,
  onSelectApplicationStatus,
  onSelectReportStatus,
  onSelectTricycle,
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
  const [openSection, setOpenSection] = useState<string | null>(null)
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

  const attentionItems = useMemo(() => {
    const items: Array<{ label: string; count: number; action: () => void; variant: 'destructive' | 'warning' | 'default' }> = [
      { label: 'Pending Top-Ups', count: 0, action: () => onSelectUsersFilter('GIGCOINS'), variant: 'warning' },
      { label: 'Open Reports', count: data?.openReportsCount ?? 0, action: () => onSelectReportStatus('PENDING'), variant: 'destructive' },
      { label: 'Pending Appeals', count: data?.pendingAppealsCount ?? 0, action: () => onSelectReportStatus('APPEALED'), variant: 'warning' },
      { label: 'Merchants Pending Review', count: data?.pendingMerchants ?? 0, action: () => onSelectGigsFilter('TOTAL'), variant: 'warning' },
      { label: 'Providers Pending Review', count: data?.pendingServiceProviders ?? 0, action: () => onSelectGigsFilter('TOTAL'), variant: 'warning' },
      { label: 'TODAs Pending Review', count: data?.pendingTodas ?? 0, action: onSelectTricycle, variant: 'warning' },
      { label: 'Tricycle Drivers Pending Admin', count: data?.pendingTricycleDrivers ?? 0, action: onSelectTricycle, variant: 'warning' },
    ]
    return items.filter((item) => item.count > 0)
  }, [data, onSelectUsersFilter, onSelectGigsFilter, onSelectReportStatus, onSelectTricycle])

  if (isLoading && !data) return <Loading label="Loading overview" />
  if (error) return <EmptyState title="Could not load overview" body={error.message || 'Please try again in a moment.'} />
  if (!data) return null

  const appsByStatus = data.applicationsByStatus ?? {}
  const totalApplications = data.totalApplications ?? 0
  const totalPartners = (data.totalMerchants ?? 0) + (data.totalServiceProviders ?? 0) + (data.totalProperties ?? 0)

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortAsc((v) => !v)
    } else {
      setSortKey(key)
      setSortAsc(false)
    }
  }

  function toggleSection(section: string) {
    setOpenSection((prev) => (prev === section ? null : section))
  }

  return (
    <div className="flex flex-col gap-5 px-4 pt-4 pb-6">
      <div className="flex shrink-0 w-full min-w-0 items-center gap-2">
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

      {attentionItems.length > 0 ? (
        <section className="flex flex-col gap-2.5" aria-label="Needs attention">
          <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <AlertCircle className="size-3.5 text-destructive" aria-hidden="true" />
            Needs attention
          </h2>
          <div className="flex flex-wrap gap-2">
            {attentionItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={cn(
                  'inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  item.variant === 'destructive'
                    ? 'border-destructive/25 bg-destructive/8 text-destructive hover:bg-destructive/15'
                    : item.variant === 'warning'
                    ? 'border-warning-border bg-warning-soft text-warning-ink hover:bg-warning-soft/70'
                    : 'border-border bg-secondary text-secondary-foreground hover:bg-muted'
                )}
                aria-label={`${item.label}: ${item.count} items`}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-background/70 px-1.5 py-0.5 text-[11px] font-bold tabular-nums">{item.count}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-success/25 bg-success-soft px-4 py-3 text-center">
          <CheckCircle2 className="size-4 shrink-0 text-success-ink" aria-hidden="true" />
          <p className="text-sm font-semibold text-success-ink">All caught up — no pending reviews</p>
        </div>
      )}

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3" aria-label="Core KPIs">
        <KpiCard
          title="Users"
          value={data.totalUsers ?? 0}
          metrics={[
            { label: 'Active', value: data.activeUsers ?? 0 },
            { label: 'Clients', value: data.totalClients ?? 0 },
            { label: 'Gigsters', value: data.totalGigsters ?? 0 },
          ]}
          onClick={() => onSelectUsersFilter('TOTAL')}
        />
        <KpiCard
          title="Gigs"
          value={data.openGigs ?? 0}
          metrics={[
            { label: 'Total', value: data.totalGigs ?? 0 },
            { label: 'Urgent', value: data.urgentGigsToday ?? 0 },
            { label: 'Done', value: data.completedGigs ?? 0 },
          ]}
          onClick={() => onSelectGigsFilter('OPEN')}
        />
        <KpiCard
          title="GigCoins"
          value={`${data.totalGigCoinsInCirculation ?? 0} GC`}
          metrics={[]}
          onClick={() => onSelectUsersFilter('GIGCOINS')}
        />
        <KpiCard
          title="Completed value"
          value={formatPeso(data.totalCompletedGigValuePhp ?? 0)}
          metrics={[
            { label: 'Merchant', value: data.merchantGigs ?? 0 },
            { label: 'Service', value: data.serviceGigs ?? 0 },
          ]}
          onClick={() => onSelectGigsFilter('COMPLETED')}
        />
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Top Barangays</SectionTitle>
        {barangays.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No location data yet.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
            <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,2.75rem))] items-center gap-2 border-b border-border bg-surface-sunken px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <span className="min-w-0 truncate">Location</span>
              <SortHeader label="Users" active={sortKey === 'userCount'} asc={sortAsc} onClick={() => toggleSort('userCount')} />
              <SortHeader label="Gigs" active={sortKey === 'gigCount'} asc={sortAsc} onClick={() => toggleSort('gigCount')} />
              <SortHeader label="Done" active={sortKey === 'completedGigCount'} asc={sortAsc} onClick={() => toggleSort('completedGigCount')} />
            </div>
            <div className="divide-y divide-border/70">
              {barangays.map((b) => (
                <BarangayRow key={`${b.barangay}|${b.city}`} row={b} />
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="space-y-2 border-t border-border pt-4">
        <CollapsibleSection
          title={`Applications (${totalApplications})`}
          isOpen={openSection === 'applications'}
          onToggle={() => toggleSection('applications')}
        >
          <div className="space-y-2 pt-2">
            {(Object.keys(APPLICATION_STATUS_LABELS) as ApplicationStatus[]).map((status) => {
              const count = appsByStatus[status] ?? 0
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onSelectApplicationStatus(status)}
                  className={cn(
                    'flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-3 text-left outline-none transition-colors',
                    'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    count > 0 ? 'text-foreground' : 'text-muted-foreground/70'
                  )}
                  aria-label={`${APPLICATION_STATUS_LABELS[status]}: ${count}`}
                >
                  <span className="truncate text-[13px] font-medium capitalize">{APPLICATION_STATUS_LABELS[status].toLowerCase()}</span>
                  <span className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                    count > 0 ? 'bg-primary-soft text-[var(--accent-ink)]' : 'bg-secondary text-muted-foreground'
                  )}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </CollapsibleSection>
        <CollapsibleSection
          title={`Partners &amp; Catalog (${totalPartners})`}
          isOpen={openSection === 'partners'}
          onToggle={() => toggleSection('partners')}
        >
          <div className="space-y-2 pt-2">
            <StatRow label="Total Merchants" value={data.totalMerchants ?? 0} highlight={data.pendingMerchants ?? 0} highlightLabel="pending review" onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Active Merchants" value={data.activeMerchants ?? 0} onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Open Stores" value={data.openMerchants ?? 0} onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Total Services" value={data.totalServiceProviders ?? 0} highlight={data.pendingServiceProviders ?? 0} highlightLabel="pending review" onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Active Providers" value={data.activeServiceProviders ?? 0} onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Verified Providers" value={data.verifiedServiceProviders ?? 0} onClick={() => onSelectGigsFilter('TOTAL')} />
            <StatRow label="Total Properties" value={data.totalProperties ?? 0} highlight={data.pendingProperties ?? 0} highlightLabel="pending review" />
            <StatRow label="Active Properties" value={data.activeProperties ?? 0} />
            {(Object.keys(STAY_STATUS_LABELS) as StayStatus[]).map((status) => (
              <StatRow key={status} label={`Stays · ${STAY_STATUS_LABELS[status]}`} value={data.staysByStatus?.[status] ?? 0} />
            ))}
            <StatRow label="Gig Coins from stays" value={data.stayGigCoinsEarned ?? 0} />
          </div>
        </CollapsibleSection>
      </div>
    </div>
  )
}

function KpiCard({
  title,
  value,
  metrics = [],
  onClick,
}: {
  title: string
  value: string | number
  metrics?: { label: string; value: string | number }[]
  onClick?: () => void
}) {
  const isClickable = typeof onClick === 'function'
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-3.5 text-left shadow-card outline-none transition-all',
        'hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        isClickable ? 'cursor-pointer active:bg-surface-sunken/60' : 'cursor-default'
      )}
      aria-label={onClick ? `${title}: ${value}` : undefined}
    >
      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{title}</span>
      <span className="text-xl leading-none font-extrabold tracking-tight tabular-nums break-words text-foreground sm:text-[22px]">{value}</span>
      {metrics.length > 0 ? (
        <dl className="mt-auto flex flex-col gap-1 border-t border-border/70 pt-2">
          {metrics.map((metric) => (
            <div key={metric.label} className="flex items-baseline justify-between gap-2 text-[11px]">
              <dt className="min-w-0 truncate text-muted-foreground">{metric.label}</dt>
              <dd className="shrink-0 font-semibold tabular-nums text-foreground">{metric.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </button>
  )
}

function StatRow({
  label,
  value,
  highlight = 0,
  highlightLabel,
  onClick,
}: {
  label: string
  value: number
  highlight?: number
  highlightLabel?: string
  onClick?: () => void
}) {
  const isClickable = typeof onClick === 'function'
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-10 w-full items-center justify-between gap-3 rounded-xl px-3 outline-none transition-colors',
        'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isClickable ? 'cursor-pointer' : 'cursor-default'
      )}
    >
      <span className="truncate text-[13px] font-medium">{label}</span>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-base font-bold tabular-nums text-foreground">{value}</span>
        {highlight > 0 && highlightLabel && (
          <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning-ink">
            {highlight} {highlightLabel}
          </span>
        )}
      </div>
    </button>
  )
}

function CollapsibleSection({
  title,
  isOpen,
  onToggle,
  children,
}: {
  title: string
  isOpen: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <button
        type="button"
        onClick={onToggle}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 py-3 text-[13px] font-semibold text-foreground outline-none transition-colors hover:bg-surface-sunken/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-expanded={isOpen}
      >
        <span className="min-w-0 truncate text-left">{title}</span>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <ChevronDown className={cn('size-4 transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
        </span>
      </button>
      {isOpen && <div className="border-t border-border">{children}</div>}
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{children}</h2>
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
      className={cn(
        'inline-flex items-center justify-end gap-0.5 whitespace-nowrap rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active && 'text-foreground',
      )}
    >
      {label}
      {active ? asc ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" /> : null}
    </button>
  )
}

function BarangayRow({ row }: { row: BarangayStatsDTO }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,minmax(0,2.75rem))] items-center gap-2 px-3.5 py-2.5 transition-colors hover:bg-surface-sunken/60">
      <span className="flex min-w-0 items-center gap-1.5">
        <MapPin className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate text-xs font-medium">
          {row.barangay}
          {row.city ? <span className="font-normal text-muted-foreground">, {row.city}</span> : null}
        </span>
      </span>
      <span className="text-right text-xs font-semibold tabular-nums text-foreground">
        {row.userCount}
        <span className="sr-only"> users</span>
      </span>
      <span className="text-right text-xs font-semibold tabular-nums text-foreground">
        {row.gigCount}
        <span className="sr-only"> gigs</span>
      </span>
      <span className="text-right text-xs font-semibold tabular-nums text-muted-foreground">
        {row.completedGigCount}
        <span className="sr-only"> completed</span>
      </span>
    </div>
  )
}