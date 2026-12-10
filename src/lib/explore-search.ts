export type ExploreTab = 'gigs' | 'tricycle' | 'gigsters' | 'merchant' | 'services' | 'properties'

export const EXPLORE_TAB_KEYWORDS: Record<ExploreTab, readonly string[]> = {
  merchant: ['merchant', 'merchants', 'store', 'stores', 'shop', 'shops', 'tindahan', 'kainan', 'cafe', 'kapehan', 'bakery', 'resto', 'restaurant', 'stall', 'seller'],
  gigsters: ['gigster', 'gigsters', 'helper', 'helpers', 'worker', 'workers', 'freelancer', 'gig worker', 'gig workers', 'maglilinis', 'magluluto'],
  services: ['service', 'services', 'serbisyo', 'repair', 'cleaning', 'tutor', 'tutoring', 'plumbing', 'aircon', 'electrical', 'pa-ayos', 'pa-linis'],
  properties: ['property', 'properties', 'hotel', 'resort', 'apartment', 'stay', 'stays', 'tuluyan', 'pahingahan'],
  tricycle: ['tricycle', 'trike', 'pasakay', 'sakay', 'hatid', 'padeliver', 'pabili', 'padala', 'delivery', 'errand', 'errands'],
  gigs: ['gig', 'gigs', 'job', 'jobs', 'raket', 'task', 'tasks'],
}

export type ExploreTabIntent = { tab: ExploreTab; keyword: string; index: number; length: number }

export function findExploreTabIntent(query: string): ExploreTabIntent | undefined {
  const matches: ExploreTabIntent[] = []
  for (const [tab, keywords] of Object.entries(EXPLORE_TAB_KEYWORDS) as [ExploreTab, readonly string[]][]) {
    for (const keyword of keywords) {
      const phrase = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/gu, '\\s+')
      const match = new RegExp(`\\b${phrase}\\b`, 'giu').exec(query)
      if (match) matches.push({ tab, keyword, index: match.index, length: match[0].length })
    }
  }
  return matches.sort((a, b) => a.index - b.index || b.length - a.length)[0]
}

export function hasIncompleteTabKeywordPhrase(query: string, intent: { index: number; keyword: string }) {
  if (intent.keyword.includes(' ')) return false
  const typedTail = query.slice(intent.index).toLowerCase()
  return Object.values(EXPLORE_TAB_KEYWORDS).some((keywords) =>
    keywords.some((keyword) => {
      const phrase = keyword.toLowerCase()
      return phrase.includes(' ') && phrase.length > typedTail.length && phrase.startsWith(typedTail)
    }),
  )
}

export function cleanSearchLeadIns(query: string) {
  return query
    .replace(/^(?:(?:i['’]?m\s+looking\s+for|looking\s+for|naghahanap(?:\s+ako)?\s+ng|gusto\s+ko\s+ng|pabili\s+ng|pa[-\s]?order\s+ng|search(?:\s+for)?|find|show(?:\s+me)?)(?:\s+(?:a|an|the))?\b[\s,.:;-]*)+/iu, '')
    .replace(/^[\s,.:;!?-]+|[\s,.:;!?-]+$/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
}

/** Words that only name a tab; searching for them means "show me that tab", so they are not a search term. */
export const TAB_NAME_KEYWORDS: readonly string[] = [
  'merchant', 'merchants', 'store', 'stores', 'shop', 'shops',
  'gigster', 'gigsters', 'service', 'services', 'serbisyo',
  'tricycle', 'trike', 'gig', 'gigs', 'job', 'jobs',
  'property', 'properties', 'hotel', 'resort', 'apartment', 'stay', 'stays',
]

/** The search text to carry to the intent's tab: lead-ins removed, and the keyword too when it only names a tab. */
export function searchTermForTab(query: string, intent: ExploreTabIntent): string {
  const withoutLeadIn = cleanSearchLeadIns(query)
  if (!TAB_NAME_KEYWORDS.includes(intent.keyword.toLowerCase())) return withoutLeadIn
  const found = findExploreTabIntent(withoutLeadIn)
  if (!found || found.keyword !== intent.keyword) return withoutLeadIn
  return cleanSearchLeadIns(`${withoutLeadIn.slice(0, found.index)} ${withoutLeadIn.slice(found.index + found.length)}`)
}

/**
 * The current tab wins while it has matches; only an empty result moves the search to the tab the query names.
 * A query that is nothing but a tab name ("tricycle") always opens that tab.
 */
export function resolveSearchTab(
  current: ExploreTab,
  intent: ExploreTabIntent | undefined,
  currentResultCount: number,
  query = '',
  enabledTabs?: readonly ExploreTab[],
): ExploreTab {
  if (!intent || intent.tab === current) return current
  if (enabledTabs && !enabledTabs.includes(intent.tab)) return current
  if (currentResultCount > 0 && (!query || searchTermForTab(query, intent) !== '')) return current
  return intent.tab
}

/** What the source tab searches for: lead-ins removed, and a bare name of that same tab ("gigster linis") too. */
export function queryForTab(query: string, tab: ExploreTab): string {
  const intent = findExploreTabIntent(query)
  return intent && intent.tab === tab ? searchTermForTab(query, intent) : cleanSearchLeadIns(query)
}
