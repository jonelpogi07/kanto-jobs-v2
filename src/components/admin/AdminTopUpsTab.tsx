import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/services/api'
import { useRefreshAll } from '@/hooks/use-api'
import { StatusPill } from '@/components/admin/admin-shared'
import { Pagination } from '@/components/admin/admin-shared'
import { cn } from '@/lib/utils'
import { formatPeso } from '@/lib/format'
import type { AdminTopupRequestDTO, TopupStatus } from '@/types'

const STATUSES: { value: TopupStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
]

export function AdminTopUpsTab() {
  const [statusFilter, setStatusFilter] = useState<TopupStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(0)
  const [size] = useState(20)
  const [data, setData] = useState<{ items: AdminTopupRequestDTO[]; total: number }>({ items: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [approveId, setApproveId] = useState<number | null>(null)
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [rejectNote, setRejectNote] = useState('')
  const closeRejectDialog = () => {
    setRejectNote('')
    setRejectId(null)
  }
  const refreshAll = useRefreshAll()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await api.admin.topups({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        page,
        size,
      })
      setData({ items: response.content, total: response.totalElements })
    } catch (cause) {
      toast.error('Could not load top-up requests', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setLoading(false)
    }
  }, [statusFilter, page, size])

  useEffect(() => { load() }, [load])

  async function handleApprove(id: number) {
    setApproveId(id)
    try {
      await api.admin.approveTopup(id)
      toast.success('Top-up approved')
      await load()
      await refreshAll()
    } catch (cause) {
      toast.error('Could not approve top-up', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setApproveId(null)
    }
  }

  async function handleReject(id: number) {
    setRejectId(id)
    try {
      await api.admin.rejectTopup(id, { note: rejectNote.trim() || undefined })
      toast.success('Top-up rejected')
      setRejectNote('')
      await load()
      await refreshAll()
    } catch (cause) {
      toast.error('Could not reject top-up', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setRejectId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:gap-4 gap-2">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Button
              key={s.value}
              type="button"
              variant={statusFilter === s.value ? 'default' : 'outline'}
              className={cn(
                'whitespace-nowrap',
                statusFilter === s.value ? 'bg-primary text-primary-foreground' : '',
              )}
              onClick={() => { setStatusFilter(s.value); setPage(0) }}
            >
              {s.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {loading && data.items.length === 0 ? (
          <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            <table className="w-full text-sm divide-y divide-border">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left p-3">User</th>
                  <th className="text-right p-3 pr-4">Amount</th>
                  <th className="text-left p-3">Reference Number</th>
                  <th className="text-left p-3">Proof</th>
                  <th className="text-center p-3">Status</th>
                  <th className="text-left p-3">Created</th>
                  <th className="text-right p-3 pr-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <tr key={t.id} className="hover:bg-muted/50">
                    <td className="p-3">
                      <div className="font-medium truncate max-w-[140px]">{t.userName ?? `User #${t.userId}`}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-[140px]">{t.userEmail ?? ''}</div>
                      {t.userPhone && (
                        <div className="text-xs text-muted-foreground truncate max-w-[140px]">{t.userPhone}</div>
                      )}
                    </td>
                    <td className="text-right p-3 pr-4">
                      <div className="font-semibold">{t.gigcoinsAmount} GigCoin{t.gigcoinsAmount === 1 ? '' : 's'}</div>
                      <div className="text-xs text-muted-foreground">{formatPeso(t.amountPhp)}</div>
                    </td>
                    <td className="p-3">
                      <div className="text-xs font-medium truncate max-w-[160px]" title={t.referenceNumber}>{t.referenceNumber}</div>
                    </td>
                    <td className="p-3">
                      {t.proofUrl ? (
                        <a href={t.proofUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline text-primary hover:text-primary-foreground">
                          View receipt
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">—</span>
                      )}
                    </td>
                      <td className="text-center p-3">
                        <StatusPill
                          label={t.status}
                          tone={t.status === 'APPROVED' ? 'green' : t.status === 'REJECTED' ? 'red' : 'amber'}
                        />
                      </td>
                    <td className="text-left p-3">
                      <div className="text-xs text-muted-foreground">
                        {t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}
                      </div>
                      {t.reviewedAt && t.reviewedByName && (
                        <div className="text-xs text-muted-foreground">
                          Reviewed {new Date(t.reviewedAt).toLocaleString()} by {t.reviewedByName}
                        </div>
                      )}
                    </td>
                    <td className="text-right p-3 pr-4">
                      {t.status === 'PENDING' ? (
                        <div className="flex items-center gap-1">
                          <Button size="sm" onClick={() => handleApprove(t.id)} disabled={approveId === t.id}>
                            {approveId === t.id ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : 'Approve'}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setRejectId(t.id)}
                            disabled={rejectId === t.id}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{t.status === 'APPROVED' ? 'Credited' : 'Balance untouched'}</span>
                      )}
                      {t.adminNote && (
                        <div className="mt-1 text-xs text-muted-foreground italic truncate max-w-[180px]" title={t.adminNote}>{t.adminNote}</div>
                      )}
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-xs text-muted-foreground">
                      No top-up requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(data.total / size))}
              totalElements={data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Dialog open={rejectId != null} onOpenChange={(open) => { if (!open) closeRejectDialog() } }>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject Top-Up Request</DialogTitle>
            <DialogDescription>
              Rejecting returns no GigCoins to the user. Optionally record a reason visible to the user.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="reject-note">Rejection Note (optional)</Label>
              <Textarea
                id="reject-note"
                value={rejectNote}
                onChange={(event) => setRejectNote(event.target.value)}
                placeholder="Why is this top-up request being rejected?"
                className="min-h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-10" onClick={() => setRejectId(null)}>
              Cancel
            </Button>
            <Button className="h-10 font-bold" variant="destructive" onClick={() => void handleReject(rejectId!)} disabled={rejectId === null}>
              {rejectId === null ? <Loader2 className="animate-spin size-3.5 mr-2" aria-hidden="true" /> : null}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
