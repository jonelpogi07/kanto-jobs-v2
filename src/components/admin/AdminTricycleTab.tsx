import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BottomSheetModal } from '@/components/ui/bottom-sheet-modal'
import { Input } from '@/components/ui/input'
import { Loading, EmptyState, Pagination, StatusPill, useDebouncedValue } from '@/components/admin/admin-shared'
import { useAdminTodas, useAdminTricycleDrivers } from '@/hooks/use-admin-api'
import { DocumentButton } from '@/components/photo-lightbox'
import { api } from '@/services/api'
import type {
  TodaDTO,
  TodaStatus,
  TricycleDriverDTO,
  TricycleDriverStatus,
  TricycleModerationRequest,
} from '@/types'

const TODA_TONES: Record<TodaStatus, 'gray' | 'green' | 'amber' | 'red' | 'blue'> = {
  PENDING: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'gray',
}

const DRIVER_TONES: Record<TricycleDriverStatus, 'gray' | 'green' | 'amber' | 'red' | 'blue'> = {
  PENDING_TODA: 'blue',
  PENDING_ADMIN: 'amber',
  APPROVED: 'green',
  REJECTED: 'red',
  SUSPENDED: 'gray',
}

export function AdminTricycleTab() {
  const [subTab, setSubTab] = useState<'todas' | 'drivers'>('todas')
  const [todaStatus, setTodaStatus] = useState<'ALL' | TodaStatus>('ALL')
  const [driverStatus, setDriverStatus] = useState<'ALL' | TricycleDriverStatus>('ALL')
  const [todaPage, setTodaPage] = useState(0)
  const [driverPage, setDriverPage] = useState(0)
  const [todaFilter, setTodaFilter] = useState('ALL')
  const [todaQuery, setTodaQuery] = useState('')
  const [selectedToda, setSelectedToda] = useState<TodaDTO | null>(null)
  const [todaDetail, setTodaDetail] = useState<TodaDTO | null>(null)
  const [driverDetail, setDriverDetail] = useState<TricycleDriverDTO | null>(null)
  const { mutate } = useSWRConfig()

  const todas = useAdminTodas({ status: todaStatus === 'ALL' ? undefined : todaStatus, page: todaPage })
  const todaChoices = useAdminTodas({ q: useDebouncedValue(todaQuery).trim() || undefined, page: 0 })
  // Keep the selected TODA listed even when a new search drops it from the results.
  const todaOptions = todaChoices.data?.content ?? []
  const todaOptionsShown =
    selectedToda && !todaOptions.some((item) => item.id === selectedToda.id) ? [selectedToda, ...todaOptions] : todaOptions
  const drivers = useAdminTricycleDrivers({
    status: driverStatus === 'ALL' ? undefined : driverStatus,
    todaId: todaFilter === 'ALL' ? undefined : Number(todaFilter),
    page: driverPage,
  })

  async function moderateToda(id: number, request: TricycleModerationRequest) {
    try {
      const updated = await api.admin.moderateToda(id, request)
      setTodaDetail(updated)
      await mutate((key) => Array.isArray(key) && key[0] === '/admin/todas')
      toast.success('TODA updated')
    } catch (error) {
      toast.error('Could not update the TODA', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  async function moderateDriver(id: number, request: TricycleModerationRequest) {
    try {
      const updated = await api.admin.moderateTricycleDriver(id, request)
      setDriverDetail(updated)
      await mutate((key) => Array.isArray(key) && key[0] === '/admin/tricycle-drivers')
      toast.success('Driver updated')
    } catch (error) {
      toast.error('Could not update the driver', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid grid-cols-2 rounded-full bg-muted p-1" role="tablist" aria-label="Tricycle moderation">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'todas'}
          onClick={() => setSubTab('todas')}
          className={`rounded-full py-2 text-xs font-bold ${subTab === 'todas' ? 'bg-background shadow' : 'text-muted-foreground'}`}
        >
          TODAs
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'drivers'}
          onClick={() => setSubTab('drivers')}
          className={`rounded-full py-2 text-xs font-bold ${subTab === 'drivers' ? 'bg-background shadow' : 'text-muted-foreground'}`}
        >
          Drivers
        </button>
      </div>

      {subTab === 'todas' ? (
        <section className="flex flex-col gap-3">
          <Select value={todaStatus} onValueChange={(value) => { setTodaPage(0); setTodaStatus((value as TodaStatus | 'ALL') ?? 'ALL') }}>
            <SelectTrigger aria-label="Filter TODAs by status" className="h-10 w-48 rounded-xl">
              <SelectValue>{todaStatus === 'ALL' ? 'All statuses' : todaStatus}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {(['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const).map((value) => (
                <SelectItem key={value} value={value}>{value === 'ALL' ? 'All statuses' : value}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {todas.isLoading ? <Loading label="Loading TODAs" /> : !todas.data?.content.length ? (
            <EmptyState title="No TODAs found" body="Approved and pending TODAs appear here." />
          ) : (
            <ul className="flex flex-col gap-2">
              {todas.data.content.map((toda) => (
                <li key={toda.id}>
                  <button
                    type="button"
                    onClick={() => setTodaDetail(toda)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 text-left hover:bg-secondary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{toda.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {toda.barangay}, {toda.city} · {toda.presidentName ?? 'No president'}
                      </span>
                    </span>
                    <StatusPill label={toda.status} tone={TODA_TONES[toda.status]} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {todas.data ? (
            <Pagination
              page={todaPage}
              totalPages={todas.data.totalPages}
              totalElements={todas.data.totalElements}
              onPageChange={setTodaPage}
            />
          ) : null}
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Select value={driverStatus} onValueChange={(value) => { setDriverPage(0); setDriverStatus((value as TricycleDriverStatus | 'ALL') ?? 'ALL') }}>
              <SelectTrigger aria-label="Filter drivers by status" className="h-10 w-52 rounded-xl">
                <SelectValue>{driverStatus === 'ALL' ? 'All statuses' : driverStatus}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(['ALL', 'PENDING_TODA', 'PENDING_ADMIN', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const).map((value) => (
                  <SelectItem key={value} value={value}>{value === 'ALL' ? 'All statuses' : value}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              aria-label="Search TODA name"
              placeholder="Search TODA name"
              value={todaQuery}
              onChange={(event) => setTodaQuery(event.target.value)}
              className="h-10 w-52 rounded-xl"
            />
            <Select
              value={todaFilter}
              onValueChange={(value) => {
                setDriverPage(0)
                setTodaFilter(value ?? 'ALL')
                setSelectedToda(todaOptionsShown.find((item) => String(item.id) === value) ?? null)
              }}
            >
              <SelectTrigger aria-label="Filter drivers by TODA" className="h-10 w-52 rounded-xl">
                <SelectValue>
                  {todaFilter === 'ALL' ? 'All TODAs' : selectedToda?.name ?? 'TODA'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All TODAs</SelectItem>
                {todaOptionsShown.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {drivers.isLoading ? <Loading label="Loading drivers" /> : !drivers.data?.content.length ? (
            <EmptyState title="No drivers found" body="Driver applications appear here." />
          ) : (
            <ul className="flex flex-col gap-2">
              {drivers.data.content.map((driver) => (
                <li key={driver.id}>
                  <button
                    type="button"
                    onClick={() => setDriverDetail(driver)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 text-left hover:bg-secondary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">{driver.userName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {driver.todaName} · #{driver.bodyNumber} · {driver.plateNumber}
                      </span>
                    </span>
                    <StatusPill label={driver.status} tone={DRIVER_TONES[driver.status]} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {drivers.data ? (
            <Pagination
              page={driverPage}
              totalPages={drivers.data.totalPages}
              totalElements={drivers.data.totalElements}
              onPageChange={setDriverPage}
            />
          ) : null}
        </section>
      )}

      {todaDetail ? (
        <TodaDetail
          toda={todaDetail}
          onClose={() => setTodaDetail(null)}
          onModerate={(request) => void moderateToda(todaDetail.id, request)}
        />
      ) : null}

      {driverDetail ? (
        <DriverDetail
          driver={driverDetail}
          onClose={() => setDriverDetail(null)}
          onModerate={(request) => void moderateDriver(driverDetail.id, request)}
        />
      ) : null}
    </div>
  )
}

function ReasonActions({
  actions,
  onConfirm,
}: {
  actions: { action: TricycleModerationRequest['action']; label: string; needsReason: boolean }[]
  onConfirm: (request: TricycleModerationRequest) => void
}) {
  const [pending, setPending] = useState<(typeof actions)[number] | null>(null)
  const [reason, setReason] = useState('')

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {actions.map((item) => (
          <Button
            key={item.action}
            size="sm"
            variant={item.action === 'REJECT' || item.action === 'SUSPEND' ? 'outline' : 'default'}
            onClick={() => {
              if (item.needsReason) {
                setPending(item)
                setReason('')
              } else {
                onConfirm({ action: item.action })
              }
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>
      {pending ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <Label htmlFor={`reason-${pending.action}`}>Reason (required)</Label>
          <Textarea
            id={`reason-${pending.action}`}
            value={reason}
            rows={2}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setPending(null)}>Cancel</Button>
            <Button
              size="sm"
              disabled={!reason.trim()}
              onClick={() => {
                onConfirm({ action: pending.action, reason: reason.trim() })
                setPending(null)
              }}
            >
              Confirm {pending.label.toLowerCase()}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function DocumentLink({ href, label }: { href: string; label: string }) {
  return (
    <DocumentButton href={href} className="flex flex-col gap-1 rounded-xl border border-border p-2 text-left">
      <span className="text-xs font-semibold text-[var(--accent-ink)] underline">{label}</span>
      <img src={href} alt={label} className="h-28 w-full rounded-lg object-cover" />
    </DocumentButton>
  )
}

function TodaDetail({
  toda,
  onClose,
  onModerate,
}: {
  toda: TodaDTO
  onClose: () => void
  onModerate: (request: TricycleModerationRequest) => void
}) {
  const actions =
    toda.status === 'PENDING'
      ? [
          { action: 'APPROVE' as const, label: 'Approve', needsReason: false },
          { action: 'REJECT' as const, label: 'Reject', needsReason: true },
        ]
      : toda.status === 'APPROVED'
        ? [{ action: 'SUSPEND' as const, label: 'Suspend', needsReason: true }]
        : toda.status === 'SUSPENDED'
          ? [{ action: 'REINSTATE' as const, label: 'Reinstate', needsReason: false }]
          : []

  return (
    <BottomSheetModal isOpen onClose={onClose} title={toda.name}>
      <div className="flex flex-col gap-3 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{toda.barangay}, {toda.city}</span>
          <StatusPill label={toda.status} tone={TODA_TONES[toda.status]} />
        </div>
        <p className="text-sm">President: <strong>{toda.presidentName ?? 'Unknown'}</strong></p>
        <p className="text-sm">LTFRB permit: <strong>{toda.ltfrbPermitNumber}</strong></p>
        {toda.rejectionReason ? (
          <p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{toda.rejectionReason}</p>
        ) : null}
        <DocumentLink href={toda.ltfrbPermitUrl} label="LTFRB permit" />
        {toda.presidentDriver ? (
          <div className="flex flex-col gap-2 rounded-xl bg-secondary p-3 text-xs">
            <p className="font-bold">President's driver row</p>
            <p>Plate {toda.presidentDriver.plateNumber} · Body #{toda.presidentDriver.bodyNumber}</p>
            <p>License {toda.presidentDriver.licenseNumber}</p>
            <DocumentButton href={toda.presidentDriver.licenseUrl} className="w-fit font-semibold text-[var(--accent-ink)] underline">
              View license
            </DocumentButton>
          </div>
        ) : null}
        <ReasonActions actions={actions} onConfirm={onModerate} />
      </div>
    </BottomSheetModal>
  )
}

function DriverDetail({
  driver,
  onClose,
  onModerate,
}: {
  driver: TricycleDriverDTO
  onClose: () => void
  onModerate: (request: TricycleModerationRequest) => void
}) {
  const actions =
    driver.status === 'PENDING_ADMIN'
      ? [
          { action: 'APPROVE' as const, label: 'Approve', needsReason: false },
          { action: 'REJECT' as const, label: 'Reject', needsReason: true },
        ]
      : driver.status === 'PENDING_TODA'
        ? [{ action: 'REJECT' as const, label: 'Reject', needsReason: true }]
        : driver.status === 'APPROVED'
          ? [{ action: 'SUSPEND' as const, label: 'Suspend', needsReason: true }]
          : driver.status === 'SUSPENDED'
            ? [{ action: 'REINSTATE' as const, label: 'Reinstate', needsReason: false }]
            : []

  return (
    <BottomSheetModal isOpen onClose={onClose} title={driver.userName}>
      <div className="flex flex-col gap-3 overflow-y-auto p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{driver.todaName}</span>
          <StatusPill label={driver.status} tone={DRIVER_TONES[driver.status]} />
        </div>
        <p className="text-sm">Plate: <strong>{driver.plateNumber}</strong></p>
        <p className="text-sm">Body number: <strong>#{driver.bodyNumber}</strong></p>
        <p className="text-sm">License: <strong>{driver.licenseNumber}</strong></p>
        {driver.rejectionReason ? (
          <p className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">
            Rejected by {driver.rejectedBy ?? 'ADMIN'}: {driver.rejectionReason}
          </p>
        ) : null}
        <DocumentLink href={driver.licenseUrl} label="Driver license" />
        <ReasonActions actions={actions} onConfirm={onModerate} />
      </div>
    </BottomSheetModal>
  )
}
