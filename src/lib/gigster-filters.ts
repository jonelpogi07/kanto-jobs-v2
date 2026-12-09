import type { GigsterRateType } from '@/types'

type FilterableGigster = { rateType?: GigsterRateType | null; availableDays?: string[] | null }
type GigsterFilters = { rateType: GigsterRateType[]; availableDays: string[] }

/** Empty filter lists mean "any". A gigster who takes both rate types matches either one. */
export function matchesGigsterFilters(gigster: FilterableGigster, filters: GigsterFilters): boolean {
  if (filters.rateType.length > 0) {
    const rate = gigster.rateType
    if (!rate || (rate !== 'both' && !filters.rateType.includes(rate))) return false
  }
  if (filters.availableDays.length > 0) {
    const days = gigster.availableDays ?? []
    if (!filters.availableDays.some((day) => days.includes(day))) return false
  }
  return true
}
