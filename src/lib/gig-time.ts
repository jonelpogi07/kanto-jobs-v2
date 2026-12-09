import { parseManilaDateTime } from './date-time.ts'

/** A scheduled gig whose date and time have passed can no longer be done (its time is Manila local). */
export function isPastDue(job: { timing?: string | null; scheduledAt?: string | null }, now: Date): boolean {
  if (job.timing !== 'SCHEDULED') return false
  const at = parseManilaDateTime(job.scheduledAt)
  return at !== null && at.getTime() < now.getTime()
}
