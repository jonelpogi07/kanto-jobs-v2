import { useEffect, useState } from 'react'
import { parseManilaDateTime } from '@/lib/date-time'

/** `m:ss` countdown for a dispatch window; hidden once it reaches zero. */
export function DispatchCountdown({ expiresAt, className, prefix = '' }: { expiresAt: string | null | undefined; className?: string; prefix?: string }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!expiresAt) return
    const id = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(id)
  }, [expiresAt])

  if (!expiresAt) return null
  const deadline = parseManilaDateTime(expiresAt)
  if (!deadline) return null
  const remaining = deadline.getTime() - now
  if (remaining <= 0) return null

  const minutes = Math.floor(remaining / 60_000)
  const seconds = Math.floor((remaining % 60_000) / 1_000)
  return (
    <span className={className}>
      {prefix}{minutes}:{String(seconds).padStart(2, '0')} left
    </span>
  )
}
