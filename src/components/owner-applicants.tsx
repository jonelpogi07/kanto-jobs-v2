import { ApplicantRow } from '@/components/explore/mine/applicant-row'
import { Loading } from '@/components/explore/mine/shared'
import { useJobApplications } from '@/hooks/use-api'
import type { JobPostDTO } from '@/types'

/**
 * The poster's applicants for a tricycle ride. Rides are not listed in the Gigs > Mine pills,
 * so this panel is the only place the client can screen, offer and reject a driver.
 */
export function OwnerApplicants({ job }: { job: JobPostDTO }) {
  const { data, isLoading } = useJobApplications(job.id, true)
  const applicants = (data?.content ?? []).filter((app) => app.status !== 'REJECTED')

  return (
    <section aria-labelledby="owner-applicants-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 id="owner-applicants-heading" className="text-sm font-bold">
        Applicants{applicants.length > 0 ? ` (${applicants.length})` : ''}
      </h2>
      {isLoading ? (
        <Loading />
      ) : applicants.length === 0 ? (
        <p className="text-sm text-muted-foreground">No pitches yet. Nearby TODAs see your ride now.</p>
      ) : (
        applicants.map((app) => <ApplicantRow key={app.id} app={app} job={job} />)
      )}
    </section>
  )
}
