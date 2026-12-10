/** Venue pin copy and rules. No `@/` imports: node --test cannot resolve the alias. */

export type VenueKind = 'gig' | 'service' | 'gigster' | 'delivery'

export const VENUE_COPY: Record<VenueKind, { title: string; help: string }> = {
  gig: { title: 'Where will the work happen?', help: 'Only the gigster you hire will see this pin.' },
  service: { title: 'Where should the service happen?', help: 'The provider goes to this place.' },
  gigster: { title: 'Where will the gig happen?', help: 'The gigster goes to this place.' },
  delivery: { title: 'Where should we deliver?', help: 'The driver brings the order here.' },
}

/** One line under the choice buttons while the home pin is the chosen place. */
export function venueReminder(kind: VenueKind, usingHome: boolean): string | null {
  if (!usingHome) return null
  if (kind === 'delivery') return 'Delivering to your home pin. Change it if this order goes somewhere else.'
  if (kind === 'service') return 'Booking at your home pin. Change it if the service happens somewhere else.'
  return null
}

/** Offer to keep the chosen place as the home pin only when the account has none. */
export function shouldSaveHomePin(input: { hasHome: boolean; saveAsHome: boolean }): boolean {
  return !input.hasHome && input.saveAsHome
}
