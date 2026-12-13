/** Who must answer a pending stay request. No `@/` imports: node --test cannot resolve the alias. */

export const STAY_MAX_ROUNDS = 5

interface NegotiableStay {
  status: string
  counterParty?: 'OWNER' | 'GUEST' | null
}

/** The viewer's side owes a reply: owner on a fresh or guest-countered request, guest on an owner counter. */
export function stayAwaitingMe(stay: NegotiableStay, side: 'guest' | 'owner'): boolean {
  if (stay.status !== 'PENDING') return false
  return side === 'owner' ? stay.counterParty !== 'OWNER' : stay.counterParty === 'OWNER'
}
