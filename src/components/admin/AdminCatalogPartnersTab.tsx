import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useSWRConfig } from 'swr'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAdminCatalogPartner, useAdminCatalogPartners } from '@/hooks/use-admin-api'
import { MERCHANT_CATEGORY_LABELS, PROPERTY_TYPE_LABELS, SERVICE_CATEGORY_LABELS } from '@/lib/format'
import { api } from '@/services/api'
import type { AdminCatalogPartnerDTO, UpdateAdminCatalogModerationRequest } from '@/types'
import { EmptyState, Loading, Pagination, StatusPill, useDebouncedValue } from './admin-shared'

const PAGE_SIZE = 20
type ReviewFilter = 'ALL' | 'PENDING' | 'VERIFIED' | 'SUSPENDED'

export function AdminCatalogPartnersTab({ kind }: { kind: 'merchants' | 'service-providers' | 'properties' }) {
  const { mutate: globalMutate } = useSWRConfig()
  const [query, setQuery] = useState('')
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('ALL')
  const [page, setPage] = useState(0)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [draftDeduction, setDraftDeduction] = useState('')
  const [draftFee, setDraftFee] = useState('')
  const [draftPostCost, setDraftPostCost] = useState('')
  const dirtyRef = useRef({ deduction: false, postCost: false })
  const deductionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const postCostTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const debouncedQuery = useDebouncedValue(query)
  const params = useMemo(() => ({
    q: debouncedQuery.trim() || undefined,
    verified: reviewFilter === 'PENDING' ? false : reviewFilter === 'VERIFIED' ? true : undefined,
    active: reviewFilter === 'SUSPENDED' ? false : undefined,
    page,
    size: PAGE_SIZE,
  }), [debouncedQuery, reviewFilter, page])
  const {
    data,
    error,
    isLoading,
    mutate: mutatePartners,
  } = useAdminCatalogPartners(kind, params)
  const {
    data: details,
    error: detailError,
    isLoading: isDetailLoading,
    mutate: mutateDetails,
  } = useAdminCatalogPartner(kind, expandedId)

  useEffect(() => {
    setPage(0)
  }, [debouncedQuery, reviewFilter])

  async function persistCompletionFee(partner: AdminCatalogPartnerDTO) {
    if (draftFee.trim() === '') return
    const pct = Math.max(0, Math.min(100, Math.floor(Number(draftFee))))
    if (!Number.isFinite(pct)) return
    try {
      const req = { completionFeePercent: pct }
      if (kind === 'merchants') await api.admin.updateMerchantCompletionDeduction(partner.id, req)
      else if (kind === 'properties') await api.admin.updatePropertyCompletionDeduction(partner.id, req)
      else await api.admin.updateServiceProviderCompletionDeduction(partner.id, req)
      toast.success('Completion fee updated')
      setDraftFee('')
      await Promise.all([mutatePartners(), mutateDetails()])
    } catch (cause) {
      toast.error('Could not update completion fee', { description: cause instanceof Error ? cause.message : 'Please try again.' })
    }
  }

  async function persistCompletionDeduction(partner: AdminCatalogPartnerDTO, raw: string) {
    const parsed = raw.trim() === '' ? 0 : Number(raw)
    if (!Number.isFinite(parsed)) return
    const deduction = Math.max(0, Math.min(1000, Math.floor(parsed)))
    setBusyId(partner.id)
    try {
      if (kind === 'merchants') {
        await api.admin.updateMerchantCompletionDeduction(partner.id, { completionGigCoinsDeduction: deduction })
      } else if (kind === 'properties') {
        await api.admin.updatePropertyCompletionDeduction(partner.id, { completionGigCoinsDeduction: deduction })
      } else {
        await api.admin.updateServiceProviderCompletionDeduction(partner.id, { completionGigCoinsDeduction: deduction })
      }
      toast.success('Completion deduction updated')
      dirtyRef.current.deduction = false
      setDraftDeduction(String(deduction))
      await Promise.all([mutatePartners(), mutateDetails()])
    } catch (cause) {
      toast.error('Could not update completion deduction', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setBusyId(null)
    }
  }

  async function persistGigPostCost(partner: AdminCatalogPartnerDTO, raw: string) {
    const trimmed = raw.trim()
    const parsed = trimmed === '' ? null : Number(trimmed)
    if (parsed !== null && !Number.isFinite(parsed)) return
    const cost = parsed === null
      ? null
      : Math.max(0, Math.min(kind === 'merchants' ? 1000 : 100, Math.floor(parsed)))
    setBusyId(partner.id)
    try {
      if (kind === 'merchants') {
        await api.admin.updateMerchantScreeningUnlockCost(partner.id, { screeningUnlockCost: cost })
      } else if (kind === 'properties') {
        return
      } else {
        await api.admin.updateServiceProviderGigPostCost(partner.id, { gigPostCost: cost })
      }
      toast.success(kind === 'merchants' ? 'Screening unlock cost updated' : 'Service posting cost updated')
      dirtyRef.current.postCost = false
      setDraftPostCost(cost == null ? '' : String(cost))
      await Promise.all([mutatePartners(), mutateDetails()])
    } catch (cause) {
      toast.error('Could not update gig post cost', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setBusyId(null)
    }
  }

  function onDeductionChange(partner: AdminCatalogPartnerDTO, value: string) {
    dirtyRef.current.deduction = true
    setDraftDeduction(value)
    if (deductionTimer.current) clearTimeout(deductionTimer.current)
    deductionTimer.current = setTimeout(() => { void persistCompletionDeduction(partner, value) }, 400)
  }

  function onDeductionBlur(partner: AdminCatalogPartnerDTO) {
    if (deductionTimer.current) {
      clearTimeout(deductionTimer.current)
      deductionTimer.current = null
    }
    void persistCompletionDeduction(partner, draftDeduction)
  }

  function onPostCostChange(partner: AdminCatalogPartnerDTO, value: string) {
    dirtyRef.current.postCost = true
    setDraftPostCost(value)
    if (postCostTimer.current) clearTimeout(postCostTimer.current)
    postCostTimer.current = setTimeout(() => { void persistGigPostCost(partner, value) }, 400)
  }

  function onPostCostBlur(partner: AdminCatalogPartnerDTO) {
    if (postCostTimer.current) {
      clearTimeout(postCostTimer.current)
      postCostTimer.current = null
    }
    void persistGigPostCost(partner, draftPostCost)
  }

  async function updateModeration(partner: AdminCatalogPartnerDTO, update: Partial<UpdateAdminCatalogModerationRequest>) {
    setBusyId(partner.id)
    const request = {
      isVerified: update.isVerified ?? partner.isVerified,
      isActive: update.isActive ?? partner.isActive,
    }
    try {
      if (kind === 'merchants') {
        await api.admin.moderateMerchant(partner.id, request)
      } else if (kind === 'properties') {
        if (!request.isVerified || !request.isActive) {
          const ok = window.confirm('Turning this property off cancels its upcoming confirmed stays and tells each guest. Continue?')
          if (!ok) return
        }
        await api.admin.moderateProperty(partner.id, request)
      } else {
        await api.admin.moderateServiceProvider(partner.id, request)
      }
      toast.success(`${partner.name} moderation status updated`)
      void mutatePartners().catch((cause: unknown) => {
        toast.error('Status updated, but the partner list could not refresh', {
          description: cause instanceof Error ? cause.message : 'Refresh the page to see the latest status.',
        })
      })
      void globalMutate('/admin/overview').catch((cause: unknown) => {
        toast.error('Status updated, but the overview could not refresh', {
          description: cause instanceof Error ? cause.message : 'Refresh the overview to see updated counts.',
        })
      })
      void mutateDetails().catch((cause: unknown) => {
        toast.error('Status updated, but catalog details could not refresh', {
          description: cause instanceof Error ? cause.message : 'Close and reopen the catalog details.',
        })
      })
    } catch (cause) {
      toast.error('Could not update partner status', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const rows = data?.content ?? []
  const partnerLabel = kind === 'merchants' ? 'merchant' : kind === 'properties' ? 'property' : 'service provider'
  const catalogLabel = kind === 'merchants' ? 'products' : kind === 'properties' ? 'room types' : 'packages'
  const categoryLabels: Record<string, string> = kind === 'merchants'
    ? MERCHANT_CATEGORY_LABELS
    : kind === 'properties'
      ? PROPERTY_TYPE_LABELS
      : SERVICE_CATEGORY_LABELS

  const activePartner = rows.find((partner) => partner.id === expandedId) ?? null
  const serverDeduction = details?.completionGigCoinsDeduction ?? activePartner?.completionGigCoinsDeduction ?? 0
  const serverPostCost = kind === 'merchants'
    ? details?.screeningUnlockCost ?? activePartner?.screeningUnlockCost ?? null
    : details?.gigPostCost ?? activePartner?.gigPostCost ?? null

  useEffect(() => {
    dirtyRef.current = { deduction: false, postCost: false }
    if (deductionTimer.current) clearTimeout(deductionTimer.current)
    if (postCostTimer.current) clearTimeout(postCostTimer.current)
    deductionTimer.current = null
    postCostTimer.current = null
  }, [expandedId])

  useEffect(() => {
    if (!dirtyRef.current.deduction) setDraftDeduction(String(serverDeduction))
  }, [serverDeduction, expandedId])

  useEffect(() => {
    if (!dirtyRef.current.postCost) setDraftPostCost(serverPostCost == null ? '' : String(serverPostCost))
  }, [serverPostCost, expandedId])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-28 shrink-0 flex-col justify-center gap-2 px-4">
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${partnerLabel} or owner`}
            aria-label={`Search ${partnerLabel}s`}
            className="h-11 pl-8"
          />
        </div>
        <Select value={reviewFilter} onValueChange={(value) => setReviewFilter((value as ReviewFilter) ?? 'ALL')}>
          <SelectTrigger aria-label="Filter partner review status" className="h-10 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All partners</SelectItem>
            <SelectItem value="PENDING">Pending review</SelectItem>
            <SelectItem value="VERIFIED">Verified</SelectItem>
            <SelectItem value="SUSPENDED">Suspended</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading && !data ? (
        <Loading label={`Loading ${partnerLabel}s`} />
      ) : error ? (
        <EmptyState
          title={`Could not load ${partnerLabel}s`}
          body={error instanceof Error ? error.message : 'Please try again in a moment.'}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={`No ${partnerLabel}s found`} body="Try adjusting your search or review filter." />
      ) : (
        <ul className="flex flex-col gap-3 px-4">
          {rows.map((partner) => {
            const expanded = expandedId === partner.id
            const isBusy = busyId === partner.id
            return (
              <li key={partner.id} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-bold">{partner.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {partner.categories.map(c => categoryLabels[c] ?? c).join(', ')} · {partner.barangay}{partner.city ? `, ${partner.city}` : ''}
                    </p>
                    <p className="break-all text-xs text-muted-foreground">
                      Owner: {partner.ownerName || `User #${partner.ownerId}`} · {partner.ownerEmail}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    <StatusPill
                      label={partner.isVerified ? 'Verified' : 'Pending review'}
                      tone={partner.isVerified ? 'green' : 'amber'}
                    />
                    <StatusPill label={partner.isActive ? 'Active' : 'Suspended'} tone={partner.isActive ? 'green' : 'red'} />
                    {kind === 'properties' ? (
                      <StatusPill label={`${partner.ownerCancellationCount ?? 0} owner cancels`} tone={(partner.ownerCancellationCount ?? 0) > 0 ? 'amber' : 'gray'} />
                    ) : (
                      <StatusPill
                        label={partner.isAvailable
                          ? (kind === 'merchants' ? 'Open' : 'Available')
                          : (kind === 'merchants' ? 'Closed' : 'Unavailable')}
                        tone={partner.isAvailable ? 'blue' : 'gray'}
                      />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-xs text-muted-foreground">
                    {partner.catalogItemCount} {catalogLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      aria-expanded={expanded}
                      onClick={() => setExpandedId(expanded ? null : partner.id)}
                    >
                      {expanded ? 'Hide catalog' : 'Inspect catalog'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={partner.isVerified ? 'outline' : 'default'}
                      disabled={isBusy}
                      onClick={() => void updateModeration(partner, { isVerified: !partner.isVerified })}
                    >
                      {partner.isVerified ? 'Revoke verification' : 'Approve'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={partner.isActive ? 'destructive' : 'default'}
                      disabled={isBusy}
                      onClick={() => void updateModeration(partner, { isActive: !partner.isActive })}
                    >
                      {partner.isActive ? 'Suspend' : 'Reactivate'}
                    </Button>
                  </div>
                </div>

                {expanded ? (
                  <section className="space-y-2 border-t border-border pt-3" aria-label={`${partner.name} catalog`}>
                    <div className="grid gap-3 rounded-xl bg-muted/40 p-3 sm:grid-cols-2">
                      {kind === 'merchants' ? <div className="space-y-1">
                        <Label className="text-xs">Completion Deduction (GigCoins)</Label>
                        <Input
                          type="number"
                          min="0"
                          max="1000"
                          className="w-full"
                          value={draftDeduction}
                          onChange={(event) => onDeductionChange(partner, event.target.value)}
                          onBlur={() => onDeductionBlur(partner)}
                        />
                        <p className="text-xs text-muted-foreground">
                          Balance: {(details?.gigCoinsBalance ?? partner.gigCoinsBalance ?? 0).toLocaleString()} GigCoins
                        </p>
                      </div> : null}
                      <div className="space-y-1">
                        <Label className="text-xs">
                          {kind === 'merchants' ? 'Completion fee % (of order subtotal)'
                            : kind === 'properties' ? 'Commission % (of final stay total)'
                              : 'Commission % (of job amount)'}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          className="w-full"
                          placeholder={String(partner.completionFeePercent ?? 10)}
                          value={draftFee}
                          onChange={(event) => setDraftFee(event.target.value)}
                          onBlur={() => void persistCompletionFee(partner)}
                        />
                        {kind !== 'merchants' ? <p className="text-xs text-muted-foreground">
                          Balance: {(details?.gigCoinsBalance ?? partner.gigCoinsBalance ?? 0).toLocaleString()} GigCoins. Blank placeholder shows the current rate (default 10).
                        </p> : null}
                      </div>
                      {kind !== 'properties' ? <div className="space-y-1">
                        <Label className="text-xs">
                          {kind === 'merchants' ? 'Screening Unlock Cost (GigCoins)' : 'Direct Service Posting Cost (GigCoins)'}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          max={kind === 'merchants' ? 1000 : 100}
                          className="w-full"
                          placeholder={kind === 'merchants' ? 'Standard screening cost' : 'Standard service cost'}
                          value={draftPostCost}
                          onChange={(event) => onPostCostChange(partner, event.target.value)}
                          onBlur={() => onPostCostBlur(partner)}
                        />
                        <p className="text-xs text-muted-foreground">
                          {kind === 'merchants'
                            ? 'Leave blank to use the standard screening cost. Charged once after an applicant applies.'
                            : 'Charged when a client books a direct service. Leave blank to use the standard service cost.'}
                        </p>
                      </div> : null}
                    </div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      {catalogLabel} ({details?.catalogItemCount ?? partner.catalogItemCount})
                    </h3>
                    {isDetailLoading ? (
                      <p className="text-xs text-muted-foreground" role="status">Loading catalog…</p>
                    ) : detailError ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs" role="alert">
                        <span>{detailError instanceof Error ? detailError.message : 'Could not load catalog details.'}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void mutateDetails().catch((cause: unknown) => {
                            toast.error('Could not reload catalog details', {
                              description: cause instanceof Error ? cause.message : 'Please try again.',
                            })
                          })}
                        >
                          Retry
                        </Button>
                      </div>
                    ) : (details?.catalogItems.length ?? 0) === 0 ? (
                      <p className="text-xs text-muted-foreground">No catalog items listed.</p>
                    ) : (
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {details?.catalogItems.map((item) => (
                          <li key={item.id} className="min-w-0 rounded-xl border border-border bg-background p-3">
                            <div className="flex items-start justify-between gap-2">
                              <p className="break-words text-sm font-semibold">{item.name}</p>
                              <span className="shrink-0 text-sm font-bold">₱{item.price.toFixed(2)}{kind === 'properties' ? ' / night' : ''}</span>
                            </div>
                            {item.description ? (
                              <p className="mt-1 break-words text-xs text-muted-foreground">{item.description}</p>
                            ) : null}
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <StatusPill label={item.available ? 'Active / in stock' : 'Inactive / out of stock'} tone={item.available ? 'green' : 'gray'} />
                              {item.estimatedDuration ? (
                                <span className="text-xs text-muted-foreground">{item.estimatedDuration}</span>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ) : null}
              </li>
            )
          })}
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
