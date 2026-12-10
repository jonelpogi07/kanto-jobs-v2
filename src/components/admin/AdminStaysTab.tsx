import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminProperties, useAdminStays } from '@/hooks/use-admin-api'
import { formatPeso, STAY_STATUS_LABELS } from '@/lib/format'
import type { AdminStaySearchParams, StayStatus } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20
type StatusFilter = 'ALL' | StayStatus

/** Read-only list of stay bookings, filtered by search, status, property and check-in date range. */
export function AdminStaysTab() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [propertyId, setPropertyId] = useState('ALL')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)
  // shortcut: first 100 properties only, switch to a searchable picker beyond that.
  const { data: propertyPage } = useAdminProperties({ size: 50 }) // shortcut: backend caps at 50, so the picker shows the first 50 properties; add search-as-you-type if there are more
  const debouncedQuery = useDebouncedValue(query)
  const params = useMemo<AdminStaySearchParams>(() => ({
    q: debouncedQuery.trim() || undefined,
    status: status === 'ALL' ? undefined : status,
    propertyId: propertyId === 'ALL' ? undefined : Number(propertyId),
    from: from || undefined,
    to: to || undefined,
    page,
    size: PAGE_SIZE,
  }), [debouncedQuery, status, propertyId, from, to, page])
  const { data, error, isLoading } = useAdminStays(params)

  const rows = data?.content ?? []

  return (
    <div className="flex flex-col gap-3">
      <div className="flex shrink-0 flex-col justify-center gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(0) }}
            placeholder="Search property, guest or owner"
            aria-label="Search stays"
            className="h-11 pl-8"
          />
        </div>
        <Select value={status} onValueChange={(value) => { setStatus((value as StatusFilter) ?? 'ALL'); setPage(0) }}>
          <SelectTrigger aria-label="Filter stay status" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All stays</SelectItem>
            {(Object.keys(STAY_STATUS_LABELS) as StayStatus[]).map((item) => (
              <SelectItem key={item} value={item}>{STAY_STATUS_LABELS[item]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={propertyId} onValueChange={(value) => { setPropertyId(value ?? 'ALL'); setPage(0) }}>
          <SelectTrigger aria-label="Filter by property" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All properties</SelectItem>
            {(propertyPage?.content ?? []).map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={from} max={to || undefined} aria-label="Check-in from" className="h-10"
            onChange={(event) => { setFrom(event.target.value); setPage(0) }} />
          <Input type="date" value={to} min={from || undefined} aria-label="Check-in to" className="h-10"
            onChange={(event) => { setTo(event.target.value); setPage(0) }} />
        </div>
      </div>

      {isLoading && !data ? (
        <Loading label="Loading stays" />
      ) : error ? (
        <EmptyState title="Could not load stays" body={error instanceof Error ? error.message : 'Please try again in a moment.'} />
      ) : rows.length === 0 ? (
        <EmptyState title="No stays found" body="Try adjusting your search or filters." />
      ) : (
        <ul className="flex flex-col gap-3 px-4">
          {rows.map((stay) => (
            <li key={stay.id} className="min-w-0 space-y-2 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="break-words text-sm font-bold">
                    <Link to={`/properties/${stay.propertyId}`} className="hover:underline">{stay.propertyName}</Link>
                  </h2>
                  <p className="text-xs text-muted-foreground">{stay.roomTypeName} × {stay.quantity}</p>
                </div>
                <StatusPill
                  label={STAY_STATUS_LABELS[stay.status]}
                  tone={stay.status === 'COMPLETED' ? 'green' : stay.status === 'CANCELLED' || stay.status === 'NO_SHOW' ? 'red' : 'blue'}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {stay.checkIn} to {stay.checkOut} · {formatPeso(stay.totalPrice)} · {stay.paymentMethod}
              </p>
              <p className="break-all text-xs text-muted-foreground">
                Guest: {stay.guestName || `User #${stay.guestId}`} · Owner: {stay.ownerName || `User #${stay.ownerId}`}
              </p>
              {stay.cancelReason ? (
                <p className="text-xs text-muted-foreground italic">
                  {stay.cancelledByOwner ? 'Cancelled by the owner' : 'Cancelled'}: {stay.cancelReason}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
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
