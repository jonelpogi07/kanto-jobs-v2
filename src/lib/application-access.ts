/** Chat and contact rules by application status. No `@/` imports: node --test cannot resolve the alias. */

type Status = 'INVITED' | 'PENDING' | 'SCREENING' | 'OFFERED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'

/** Stay chat threads use synthetic ids at or below -2_000_000_000 and have no application status. */
export function isStayThread(id: number): boolean {
  return id <= -2_000_000_000
}

/** In-app chat opens at screening and stays open while an offer waits. */
export function canChat(status: Status | null | undefined): boolean {
  return status === 'SCREENING' || status === 'OFFERED' || status === 'ACCEPTED'
}

/** Phone numbers and the exact venue show only once both sides accepted. */
export function contactShared(status: Status | null | undefined): boolean {
  return status === 'ACCEPTED'
}
