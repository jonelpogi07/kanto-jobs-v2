import { Fragment, useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Loader2, MapPin, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AdminFiltersSheet } from '@/components/admin/AdminFiltersSheet'
import { AdminDateRangeFilter, DEFAULT_ADMIN_DATE_RANGE, describeAdminDateRange, getAdminDateRangeBounds } from '@/components/admin/AdminDateRangeFilter'
import { AdminTimeRangeFilter, DEFAULT_ADMIN_TIME_RANGE, describeAdminTimeRange, filterAdminRecordsByTime, getAdminTimeRangeBounds } from '@/components/admin/AdminTimeRangeFilter'
import { GenerateReportButton } from '@/components/admin/GenerateReportButton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAdminUserGigsterServices, useAdminUsers } from '@/hooks/use-admin-api'
import { excelDate, exportAdminXlsx } from '@/lib/admin-xlsx'
import { formatLocation, CATEGORY_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { AdminGigCoinFilter, AdminUserActivity, AdminUserDTO, GigsterServiceDTO, Role } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20

export type AdminUsersFilterState = {
  role: 'ALL' | Role
  status: 'ALL' | 'ACTIVE' | 'SUSPENDED'
  activity: 'ALL' | AdminUserActivity
  gigCoinFilter: AdminGigCoinFilter
}

const DEFAULT_USER_FILTERS: AdminUsersFilterState = {
  role: 'ALL',
  status: 'ALL',
  activity: 'ALL',
  gigCoinFilter: 'ALL',
}

export function AdminUsersTab({
  filters,
  onFiltersChange,
}: {
  filters: AdminUsersFilterState
  onFiltersChange: Dispatch<SetStateAction<AdminUsersFilterState>>
}) {
  const { mutate } = useSWRConfig()
  const [q, setQ] = useState('')
  const debouncedQ = useDebouncedValue(q)
  const [page, setPage] = useState(0)
  const [dateRange, setDateRange] = useState(DEFAULT_ADMIN_DATE_RANGE)
  const [timeRange, setTimeRange] = useState(DEFAULT_ADMIN_TIME_RANGE)
  const [draftFilters, setDraftFilters] = useState(filters)
  const [draftDateRange, setDraftDateRange] = useState(dateRange)
  const [draftTimeRange, setDraftTimeRange] = useState(timeRange)
  const [togglingId, setTogglingId] = useState<number | null>(null)
  const [adjustTarget, setAdjustTarget] = useState<AdminUserDTO | null>(null)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const { role, status, activity, gigCoinFilter } = filters
  const dateBounds = useMemo(() => getAdminDateRangeBounds(dateRange), [dateRange])
  const timeBounds = useMemo(() => getAdminTimeRangeBounds(timeRange), [timeRange])
  const activeFilterCount =
    Number(role !== 'ALL') +
    Number(status !== 'ALL') +
    Number(activity !== 'ALL') +
    Number(gigCoinFilter !== 'ALL') +
    Number(dateRange.preset !== 'ALL_TIME') +
    Number(timeRange.preset !== 'ALL_DAY')

  const params = useMemo(
    () => ({
      q: debouncedQ.trim() || undefined,
      role: role === 'ALL' ? undefined : role,
      enabled: status === 'ACTIVE' ? true : status === 'SUSPENDED' ? false : undefined,
      activity: activity === 'ALL' ? undefined : activity,
      hasGigCoins: gigCoinFilter === 'POSITIVE',
      zeroGigCoins: gigCoinFilter === 'ZERO',
      ...dateBounds,
      ...timeBounds,
      page,
      size: PAGE_SIZE,
    }),
    [debouncedQ, role, status, activity, gigCoinFilter, dateBounds.startDate, dateBounds.endDate, timeBounds.timeStartSeconds, timeBounds.timeEndSeconds, timeBounds.timeEndInclusive, page],
  )

  const { data, error, isLoading, mutate: mutateUsers } = useAdminUsers(params)

  useEffect(() => {
    setPage(0)
  }, [filters.role, filters.status, filters.activity, gigCoinFilter, dateRange, timeRange])

  function updateFilter(fn: () => void) {
    fn()
    setPage(0)
  }

  function setDraftFilter<K extends keyof AdminUsersFilterState>(key: K, value: AdminUsersFilterState[K]) {
    setDraftFilters((current) => ({ ...current, [key]: value }))
  }

  function openFilters() {
    setDraftFilters(filters)
    setDraftDateRange(dateRange)
    setDraftTimeRange({ ...timeRange })
  }

  function resetDraftFilters() {
    setDraftFilters(DEFAULT_USER_FILTERS)
    setDraftDateRange(DEFAULT_ADMIN_DATE_RANGE)
    setDraftTimeRange({ ...DEFAULT_ADMIN_TIME_RANGE })
  }

  function applyDraftFilters() {
    onFiltersChange(draftFilters)
    setDateRange(draftDateRange)
    setTimeRange(draftTimeRange)
    setPage(0)
  }

  async function toggleStatus(u: AdminUserDTO) {
    setTogglingId(u.id)
    try {
      const updated = await api.admin.setUserStatus(u.id, !u.enabled)
      toast.success(updated.enabled ? 'User activated' : 'User suspended', {
        description: `${updated.fullName ?? updated.email ?? `User #${u.id}`} is now ${updated.enabled ? 'active' : 'suspended'}.`,
      })
      void Promise.all([mutateUsers(), mutate('/admin/overview')]).catch((error: unknown) => {
        toast.error('User status changed, but the admin data could not refresh', {
          description: error instanceof Error ? error.message : 'Refresh the page to see the latest data.',
        })
      })
    } catch (e) {
      toast.error('Could not update user status', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setTogglingId(null)
    }
  }

  const rows = data?.content ?? []
  const exportReport = () => exportAdminXlsx<AdminUserDTO>({
    reportName: 'Admin Users Report',
    fileName: 'kanto-jobs-users',
    filters: [
      ['Search', debouncedQ.trim() || 'Any'],
      ['Role', role === 'ALL' ? 'All roles' : role === 'USER' ? 'User' : 'Admin'],
      ['Account status', status === 'ALL' ? 'All statuses' : status === 'ACTIVE' ? 'Active' : 'Suspended'],
      ['Activity', activity === 'ALL' ? 'All activity' : activity === 'CLIENTS' ? 'Clients (posted gigs)' : 'Gigsters (applications)'],
      ['GigCoin balance', gigCoinFilter === 'POSITIVE' ? 'With GigCoins' : gigCoinFilter === 'ZERO' ? '0 GigCoins' : 'All GigCoins'],
      ['Date range', describeAdminDateRange(dateRange)],
      ['Time of day', describeAdminTimeRange(timeRange)],
    ],
    columns: [
      { header: 'User ID', key: 'id', width: 14, value: (user) => user.id },
      { header: 'Full name', key: 'fullName', width: 28, value: (user) => user.fullName ?? '' },
      { header: 'Email', key: 'email', width: 34, value: (user) => user.email ?? '' },
      { header: 'Role', key: 'role', width: 14, value: (user) => user.role },
      { header: 'Account status', key: 'enabled', width: 18, value: (user) => user.enabled ? 'Active' : 'Suspended' },
      { header: 'Location', key: 'location', width: 30, value: (user) => formatLocation(user.barangay, user.city) || '' },
      { header: 'GigCoins', key: 'gigCoins', width: 16, numFmt: '#,##0', value: (user) => user.gigCoins },
      { header: 'Completed gigs', key: 'completedGigs', width: 18, numFmt: '#,##0', value: (user) => user.completedGigs },
      { header: 'Rating average', key: 'ratingAverage', width: 18, numFmt: '0.00', value: (user) => user.ratingAverage },
      { header: 'Joined at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (user) => excelDate(user.createdAt) },
    ],
    loadPage: (exportPage, size) => api.admin.users({
      ...params,
      q: debouncedQ.trim() || undefined,
      page: exportPage,
      size,
    }),
    filterRows: (users) => filterAdminRecordsByTime(users, timeRange, (user) => user.createdAt),
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-28 shrink-0 flex-col justify-center gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={q}
            onChange={(e) => updateFilter(() => setQ(e.target.value))}
            placeholder="Search name, email, barangay, city"
            className="h-11 min-w-0 pl-8"
            aria-label="Search users"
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
                <Label>Role</Label>
                <Select value={draftFilters.role} onValueChange={(v) => setDraftFilter('role', (v as 'ALL' | Role) ?? 'ALL')}>
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.role !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.role === 'ALL' ? 'All roles' : draftFilters.role === 'USER' ? 'User' : 'Admin'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All roles</SelectItem>
                    <SelectItem value="USER">User</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Status</Label>
                <Select value={draftFilters.status} onValueChange={(v) => setDraftFilter('status', (v as 'ALL' | 'ACTIVE' | 'SUSPENDED') ?? 'ALL')}>
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.status !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.status === 'ALL' ? 'All statuses' : draftFilters.status === 'ACTIVE' ? 'Active' : 'Suspended'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All statuses</SelectItem>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="SUSPENDED">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Activity</Label>
                <Select
                  value={draftFilters.activity}
                  onValueChange={(v) => setDraftFilter('activity', (v as 'ALL' | AdminUserActivity) ?? 'ALL')}
                >
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.activity !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.activity === 'ALL'
                        ? 'All activity'
                        : draftFilters.activity === 'CLIENTS'
                          ? 'Clients (posted gigs)'
                          : 'Gigsters (applications)'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All activity</SelectItem>
                    <SelectItem value="CLIENTS">Clients (posted gigs)</SelectItem>
                    <SelectItem value="GIGSTERS">Gigsters (applications)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>GigCoin balance</Label>
                <Select
                  value={draftFilters.gigCoinFilter}
                  onValueChange={(v) => setDraftFilter('gigCoinFilter', (v as AdminGigCoinFilter) ?? 'ALL')}
                >
                  <SelectTrigger className={cn(
                    'h-10 w-full min-w-0 rounded-2xl',
                    draftFilters.gigCoinFilter !== 'ALL' && 'border-primary/40 bg-primary/5 aria-expanded:border-primary',
                  )}>
                    <SelectValue className="min-w-0 truncate">
                      {draftFilters.gigCoinFilter === 'POSITIVE'
                        ? 'With GigCoins'
                        : draftFilters.gigCoinFilter === 'ZERO'
                          ? '0 GigCoins'
                          : 'All GigCoins'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL" className="gap-3 pr-9">All GigCoins</SelectItem>
                    <SelectItem value="POSITIVE" className="gap-3 pr-9">With GigCoins</SelectItem>
                    <SelectItem value="ZERO" className="gap-3 pr-9">0 GigCoins</SelectItem>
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
        <Loading label="Loading users" />
      ) : error ? (
        <EmptyState
          title="Could not load users"
          body={error instanceof Error ? error.message : 'Please try again in a moment.'}
        />
      ) : rows.length === 0 ? (
        <EmptyState title="No users found" body="Try adjusting your filters." />
      ) : (
        <>
          <ul className="flex flex-col gap-3 px-4 md:hidden">
            {rows.map((u) => (
              <li key={u.id} className="min-w-0 space-y-2.5 rounded-2xl border border-border bg-card p-4">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <h2 className="min-w-0 break-words text-sm font-bold">{u.fullName || `User #${u.id}`}</h2>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusPill label={u.role} tone={u.role === 'ADMIN' ? 'amber' : 'gray'} />
                    {u.isMerchant ? <StatusPill label="Merchant" tone="blue" /> : null}
                    {u.isServiceProvider ? <StatusPill label="Service" tone="blue" /> : null}
                    <StatusPill label={u.enabled ? 'Active' : 'Suspended'} tone={u.enabled ? 'green' : 'red'} />
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5 border-t border-border pt-2.5 text-xs">
                  <p className="break-all text-muted-foreground">{u.email ?? 'Email not provided'}</p>
                  <p className="flex min-w-0 items-center gap-1 text-muted-foreground">
                    <MapPin className="size-3 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 break-words">
                      {u.barangay ?? 'Location not provided'}{u.city ? `, ${u.city}` : ''}
                    </span>
                  </p>
                </div>

                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <StatusPill label={`${(u.gigCoins ?? 0).toLocaleString()} GigCoins`} tone="amber" />
                    <span className="text-xs text-muted-foreground">
                      {u.completedGigs} completed · {u.ratingAverage.toFixed(1)} rating
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant={u.enabled ? 'destructive' : 'default'}
                      size="sm"
                      disabled={togglingId === u.id}
                      onClick={() => toggleStatus(u)}
                    >
                      {togglingId === u.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                      {u.enabled ? 'Suspend' : 'Activate'}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setAdjustTarget(u)}>
                      Adjust Coins
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-expanded={expandedId === u.id}
                      onClick={() => setExpandedId(expandedId === u.id ? null : u.id)}
                    >
                      {expandedId === u.id ? 'Hide catalog' : 'Inspect catalog'}
                    </Button>
                  </div>
                </div>
                {expandedId === u.id ? <UserGigsterCatalog userId={u.id} /> : null}
              </li>
            ))}
          </ul>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">User</th>
                <th className="px-3 py-2 text-left font-semibold">Role</th>
                <th className="px-3 py-2 text-left font-semibold">Location</th>
                <th className="px-3 py-2 text-right font-semibold">GigCoins</th>
                <th className="px-3 py-2 text-right font-semibold">Done</th>
                <th className="px-3 py-2 text-left font-semibold">Status</th>
                <th className="px-3 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((u) => (
                <Fragment key={u.id}>
                <tr>
                  <td className="px-3 py-2">
                    <p className="font-semibold leading-snug">{u.fullName || `User #${u.id}`}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <StatusPill label={u.role} tone={u.role === 'ADMIN' ? 'amber' : 'gray'} />
                      {u.isMerchant ? <StatusPill label="Merchant" tone="blue" /> : null}
                      {u.isServiceProvider ? <StatusPill label="Service" tone="blue" /> : null}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      {u.barangay ?? '—'}
                      {u.city ? `, ${u.city}` : ''}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                    {(u.gigCoins ?? 0).toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{u.completedGigs}</td>
                  <td className="px-3 py-2">
                    <StatusPill label={u.enabled ? 'Active' : 'Suspended'} tone={u.enabled ? 'green' : 'red'} />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant={u.enabled ? 'destructive' : 'default'}
                        size="sm"
                        disabled={togglingId === u.id}
                        onClick={() => toggleStatus(u)}
                      >
                        {togglingId === u.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                        {u.enabled ? 'Suspend' : 'Activate'}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setAdjustTarget(u)}>
                        Coins
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-expanded={expandedId === u.id}
                        onClick={() => setExpandedId(expandedId === u.id ? null : u.id)}
                      >
                        {expandedId === u.id ? 'Hide catalog' : 'Inspect catalog'}
                      </Button>
                    </div>
                  </td>
                </tr>
                {expandedId === u.id ? (
                  <tr>
                    <td colSpan={7} className="px-3 pb-3">
                      <UserGigsterCatalog userId={u.id} />
                    </td>
                  </tr>
                ) : null}
                </Fragment>
              ))}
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

      <AdjustGigCoinsDialog
        user={adjustTarget}
        onOpenChange={(open) => !open && setAdjustTarget(null)}
        onSaved={async () => {
          await mutateUsers()
          await mutate('/admin/overview')
        }}
      />
    </div>
  )
}

function UserGigsterCatalog({ userId }: { userId: number }) {
  const { data: services, error, isLoading } = useAdminUserGigsterServices(userId)

  if (isLoading && !services) {
    return <p className="text-xs text-muted-foreground" role="status">Loading gigster services…</p>
  }
  if (error) {
    return (
      <p className="text-xs text-destructive" role="alert">
        {error instanceof Error ? error.message : 'Could not load this user’s gigster services.'}
      </p>
    )
  }
  if (!services?.length) {
    return (
      <p className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
        No gigster services listed.
      </p>
    )
  }
  return (
    <section aria-label="Gigster services catalog" className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Gigster services ({services.length})
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {services.map((service: GigsterServiceDTO) => (
          <li key={service.id} className="flex min-w-0 gap-2 rounded-xl border border-border bg-background p-3">
            {service.image ? (
              <img src={service.image} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
            ) : (
              <div className="size-12 shrink-0 rounded-lg bg-secondary" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="break-words text-sm font-semibold">{service.name}</p>
                <span className="shrink-0 text-sm font-bold">₱{service.rate}</span>
              </div>
              <p className="text-xs font-medium text-[var(--accent-ink)]">
                {service.skill ? CATEGORY_LABELS[service.skill] : 'No skill linked'}
              </p>
              {service.description ? (
                <p className="mt-1 break-words text-xs text-muted-foreground">{service.description}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusPill label={service.isActive ? 'Active' : 'Hidden'} tone={service.isActive ? 'green' : 'gray'} />
                {service.estimatedDuration ? (
                  <span className="text-xs text-muted-foreground">{service.estimatedDuration}</span>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function AdjustGigCoinsDialog({
  user,
  onOpenChange,
  onSaved,
}: {
  user: AdminUserDTO | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void | Promise<void>
}) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  function reset() {
    setAmount('')
    setReason('')
  }

  async function save() {
    if (!user) return
    const parsed = Number.parseInt(amount, 10)
    if (!Number.isFinite(parsed) || parsed === 0) {
      toast.error('Enter a non-zero whole number')
      return
    }
    setSaving(true)
    try {
      const updated = await api.admin.adjustGigCoins(user.id, { amount: parsed, reason: reason.trim() || undefined })
      toast.success('GigCoins adjusted', {
        description: `${updated.fullName ?? updated.email ?? `User #${user.id}`} now has ${updated.gigCoins} GigCoins.`,
      })
      reset()
      onOpenChange(false)
      void Promise.resolve().then(onSaved).catch((error: unknown) => {
        toast.error('GigCoins adjusted, but the admin data could not refresh', {
          description: error instanceof Error ? error.message : 'Refresh the page to see the latest data.',
        })
      })
    } catch (e) {
      toast.error('Could not adjust GigCoins', { description: e instanceof Error ? e.message : 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={user != null} onOpenChange={(open) => { if (!saving) { if (!open) reset(); onOpenChange(open) } }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust GigCoins</DialogTitle>
          <DialogDescription>
            {user ? `${user.fullName ?? user.email ?? `User #${user.id}`} · current balance ${user.gigCoins}` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="gc-amount">Amount (use negative to deduct)</Label>
            <Input
              id="gc-amount"
              type="number"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 10 or -5"
              className="h-9"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="gc-reason">Reason (optional)</Label>
            <Textarea
              id="gc-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this adjustment being made?"
              className="min-h-20"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-10" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button className="h-10 font-bold" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}