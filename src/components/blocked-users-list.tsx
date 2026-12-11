import { useEffect, useState } from 'react'
import { Loader2, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { UserAvatar } from '@/components/user-avatar'
import { api } from '@/services/api'
import type { UserSummaryDTO } from '@/types'

/** The signed-in user's block list, with unblock. */
export function BlockedUsersList() {
  const [users, setUsers] = useState<UserSummaryDTO[] | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    api.blocks
      .list()
      .then((list) => {
        if (alive) setUsers(list)
      })
      .catch(() => {
        if (alive) setUsers([])
      })
    return () => {
      alive = false
    }
  }, [])

  async function unblock(id: number) {
    setBusyId(id)
    try {
      await api.blocks.unblock(id)
      setUsers((current) => (current ?? []).filter((u) => u.id !== id))
      toast.success('User unblocked')
    } catch (e) {
      toast.error('Could not unblock', { description: e instanceof Error ? e.message : undefined })
    } finally {
      setBusyId(null)
    }
  }

  if (users === null) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading blocked users…
      </p>
    )
  }

  if (users.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <UserX className="size-4" aria-hidden="true" />
        You have not blocked anyone.
      </p>
    )
  }

  return (
    <ul className="flex flex-col divide-y divide-border">
      {users.map((u) => (
        <li key={u.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
          <UserAvatar user={u} className="size-8 text-xs" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{u.fullName || 'User'}</span>
          <Button
            type="button"
            variant="outline"
            className="h-8 shrink-0 px-3 text-xs"
            onClick={() => unblock(u.id)}
            disabled={busyId === u.id}
          >
            Unblock
          </Button>
        </li>
      ))}
    </ul>
  )
}
