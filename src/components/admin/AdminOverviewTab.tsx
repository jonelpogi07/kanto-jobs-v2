import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, MapPin, AlertCircle } from 'lucide-react'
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
import { EmptyState, Loading } from './admin-shared'

type SortKey = 'userCount' | 'gigCount' | 'completedGigCount'

type AdminOverviewTabProps = {
  onSelectUsersFilter: (shortcut: AdminUsersShortcut) => void
  onSelectGigsFilter: (shortcut: AdminGigsShortcut) => void
  onSelectApplicationStatus: (status: ApplicationStatus) => void
  onSelectReportStatus: (status: ReportStatus) => void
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
  const totalApplications = data.totalApplications ?? 0
  const totalPartners = (data.totalMerchants ?? 0) + (data.totalServiceProviders ?? 0)

  const attentionItems = useMemo(() => {
    const items: Array<{ label: string; count: number; action: () => void; variant: 'destructive' | 'warning' | 'default' }> = [
      { label: 'Pending Top-Ups', count: 0, action: () => onSelectUsersFilter('GIGCOINS'), variant: 'warning' },
      { label: 'Open Reports', count: data.openReportsCount ?? 0, action: () => onSelectReportStatus('PENDING'), variant: 'destructive' },
      { label: 'Pending Appeals', count: data.pendingAppealsCount ?? 0, action: () => onSelectReportStatus('APPEALED'), variant: 'warning' },
      { label: 'Merchants Pending Review', count: data.pendingMerchants ?? 0, action: () => onSelectGigsFilter('TOTAL'), variant: 'warning' },
      { label: 'Providers Pending Review', count: data.pendingServiceProviders ?? 0, action: () => onSelectGigsFilter('TOTAL'), variant: 'warning' },
    ]
    return items.filter((item) => item.count > 0)
  }, [data, onSelectUsersFilter, onSelectGigsFilter, onSelectReportStatus])

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortAsc((v) => !v)
    } else {
      setSortKey(key)
      setSortAsc(false)
    }
  }

  const [openSection, setOpenSection] = useState<string | null>(null)

  function toggleSection(section: string) {
    setOpenSection((prev) => (prev === section ? null : section))
  }

  return (
    <div className="flex flex-col gap-4 px-4 pb-4">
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

      {attentionItems.length > 0 ? (
        <section className="flex flex-col gap-2" aria-label="Needs attention">
          <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
            <AlertCircle className="size-3.5 text-destructive" aria-hidden="true" />
            Needs Attention
          </h2>
          <div className="flex flex-wrap gap-2">
            {attentionItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  item.variant === 'destructive'
                    ? 'bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20'
                    : item.variant === 'warning'
                    ? 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/40'
                    : 'bg-secondary text-secondary-foreground border border-border hover:bg-muted'
                )}
                aria-label={`${item.label}: ${item.count} items`}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-background/50 px-2 py-0.5 text-[11px] font-bold tabular-nums">{item.count}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-lg bg-green-50 border border-green-200 p-3 text-center dark:bg-green-900/20 dark:border-green-800/40">
          <p className="text-sm font-medium text-green-800 dark:text-green-300">All caught up — no pending reviews</p>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Core KPIs">
        <KpiCard
          title="Users"
          value={data.totalUsers ?? 0}
          subtitle={
            <>
              <span>{data.activeUsers ?? 0} Active</span>
              <span className="mx-1 text-muted-foreground">•</span>
              <span>{data.totalClients ?? 0} Clients</span>
              <span className="mx-1 text-muted-foreground">•</span>
              <span>{data.totalGigsters ?? 0} Gigsters</span>
            </>
          }
          onClick={() => onSelectUsersFilter('TOTAL')}
        />
        <KpiCard
          title="Gigs"
          value={data.openGigs ?? 0}
          subtitle={
            <>
              <span>{data.totalGigs ?? 0} Total</span>
              <span className="mx-1 text-muted-foreground">•</span>
              <span>{data.urgentGigsToday ?? 0} Urgent</span>
              <span className="mx-1 text-muted-foreground">•</span>
              <span>{data.completedGigs ?? 0} Done</span>
            </>
          }
          onClick={() => onSelectGigsFilter('OPEN')}
        />
        <KpiCard
          title="GigCoins"
          value={`${data.totalGigCoinsInCirculation ?? 0} GC`}
          subtitle={<span className="text-muted-foreground">In Circulation</span>}
          onClick={() => onSelectUsersFilter('GIGCOINS')}
        />
        <KpiCard
          title="Completed Value"
          value={formatPeso(data.totalCompletedGigValuePhp ?? 0)}
          subtitle={
            <>
              <span>{data.merchantGigs ?? 0} Merchant</span>
              <span className="mx-1 text-muted-foreground">•</span>
              <span>{data.serviceGigs ?? 0} Service</span>
            </>
          }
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
          <div className="overflow-hidden rounded-xl border border-border bg-card">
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
                    'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left outline-none transition-colors',
                    'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    count > 0 ? 'text-foreground' : 'text-muted-foreground/60'
                  )}
                  aria-label={`${APPLICATION_STATUS_LABELS[status]}: ${count}`}
                >
                  <span className="truncate text-sm font-medium capitalize">{APPLICATION_STATUS_LABELS[status].toLowerCase()}</span>
                  <span className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                    count > 0 ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground'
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
          </div>
        </CollapsibleSection>
      </div>
    </div>
  )
}

function KpiCard({
  title,
  value,
  subtitle,
  onClick,
}: {
  title: string
  value: string | number
  subtitle: React.ReactNode
  onClick?: () => void
}) {
  const isClickable = typeof onClick === 'function'
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col gap-1.5 rounded-xl border border-border bg-card p-4 outline-none transition-transform hover:-translate-y-0.5',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        isClickable ? 'cursor-pointer' : 'cursor-default'
      )}
      aria-label={onClick ? `${title}: ${value}` : undefined}
    >
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</span>
      <span className="text-2xl font-extrabold leading-tight tabular-nums text-foreground">{value}</span>
      <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">{subtitle}</div>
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
        'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 outline-none transition-colors',
        'hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isClickable ? 'cursor-pointer' : 'cursor-default'
      )}
    >
      <span className="truncate text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-lg font-bold tabular-nums text-foreground">{value}</span>
        {highlight > 0 && highlightLabel && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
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
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-3 py-3 text-sm font-medium text-foreground hover:text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-expanded={isOpen}
      >
        <span>{title}</span>
        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
      </button>
      {isOpen && <div className="border-t border-border">{children}</div>}
    </div>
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