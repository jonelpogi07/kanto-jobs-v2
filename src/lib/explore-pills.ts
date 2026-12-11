// Explore's All / mine / incoming toggle. Type-only imports keep this runnable by node for explore-pills.check.ts.
import type { ExploreTab } from '@/lib/explore-search'
import type { ApplicationDTO, JobPostDTO } from '@/types'

export type ExplorePill = 'all' | 'mine' | 'incoming'
export type PillTab = Exclude<ExploreTab, 'tricycle'>

export const PILL_ORDER: readonly ExplorePill[] = ['all', 'mine', 'incoming']

export const PILL_LABELS: Record<PillTab, Record<ExplorePill, string>> = {
  gigs: { all: 'All gigs', mine: 'Posted by me', incoming: 'Applied by me' },
  gigsters: { all: 'All gigsters', mine: 'My bookings', incoming: 'Bookings from me' },
  merchant: { all: 'All stores', mine: 'My orders', incoming: 'Orders to my store' },
  services: { all: 'All providers', mine: 'My bookings', incoming: 'Bookings for my service' },
  properties: { all: 'All places', mine: 'My stays', incoming: 'Bookings at my properties' },
}

export function hasPills(tab: ExploreTab): tab is PillTab {
  return tab !== 'tricycle'
}

export function parsePill(raw: string | null): ExplorePill {
  return raw === 'mine' || raw === 'incoming' ? raw : 'all'
}

const MY_GIGS_TARGETS: Record<string, string> = {
  applied: 'tab=gigs&pill=incoming',
  direct: 'tab=services&pill=incoming',
  stays: 'tab=properties&pill=mine',
}

/** Where an old /my-gigs?tab=… link lands now. */
export function myGigsRedirectPath(params: URLSearchParams): string {
  const target = MY_GIGS_TARGETS[params.get('tab') ?? ''] ?? 'tab=gigs&pill=mine'
  const gig = params.get('gig')
  return `/explore?${target}${gig ? `&gig=${encodeURIComponent(gig)}` : ''}`
}

// Tricycle gigs (incl. Padeliver, which also carries targetProviderId) live under Tricycle → Book.
export function isPlainPostedGig(job: JobPostDTO): boolean {
  return job.tricycleMode == null && job.targetGigsterId == null && job.targetProviderId == null
}

export function isGigsterBookingIMade(job: JobPostDTO): boolean {
  return job.tricycleMode == null && job.targetGigsterId != null
}

export function isServiceBookingIMade(job: JobPostDTO): boolean {
  return job.tricycleMode == null && job.targetProviderId != null && job.targetGigsterId == null
}

export function isGigsterBookingOfMe(app: ApplicationDTO, myUserId: number): boolean {
  return app.job?.targetGigsterId === myUserId
}

export function isServiceBookingOfMe(app: ApplicationDTO, myProviderId: number | null): boolean {
  return myProviderId != null
    && app.job?.sourceType === 'SERVICE'
    && app.job.visibility === 'DIRECT'
    && app.job.targetProviderId === myProviderId
}

// Tricycle applications are driver offers; they belong to Tricycle → Drive, not Gigs.
export function isPlainApplication(app: ApplicationDTO, myUserId: number, myProviderId: number | null): boolean {
  return app.job?.tricycleMode == null && !isGigsterBookingOfMe(app, myUserId) && !isServiceBookingOfMe(app, myProviderId)
}

/** Counteroffers waiting on me as an applicant. */
export function countOffersAwaitingMe(apps: ApplicationDTO[]): number {
  return apps.filter((a) => a.offerStatus === 'PENDING_APPLICANT' && a.job?.status === 'OPEN').length
}
