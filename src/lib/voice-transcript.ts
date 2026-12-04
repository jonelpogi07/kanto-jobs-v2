import { LOCATIONS } from '@/lib/locations'

const BARANGAY_ALIASES: Record<string, string> = {
  anupol: 'Anupul',
  kulabasa: 'Culubasa',
  kulubasa: 'Culubasa',
  'san nicholas': 'San Nicolas',
  'santo nino': 'Santo Niño',
  'santo niño': 'Santo Niño',
}

const WORD_PATTERN = String.raw`[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*`

function normalizeLocalTerms(text: string) {
  let normalized = text

  for (const [alias, canonical] of Object.entries(BARANGAY_ALIASES)) {
    normalized = normalized.replace(
      new RegExp(`(^|[^\\p{L}\\p{N}])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'giu'),
      (_match, prefix: string) => `${prefix}${canonical}`,
    )
  }

  for (const { barangay } of [...LOCATIONS].sort((a, b) => b.barangay.length - a.barangay.length)) {
    normalized = normalized.replace(
      new RegExp(`(^|[^\\p{L}\\p{N}])${barangay.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'giu'),
      (_match, prefix: string) => `${prefix}${barangay}`,
    )
  }

  return normalized
    .replace(/\bbamban\b/gi, 'Bamban')
    .replace(/\btarlac\b/gi, 'Tarlac')
    .replace(/\bg\s*cash\b/gi, 'GCash')
    .replace(/\bgcash\b/gi, 'GCash')
    .replace(/\bmaya\b/gi, 'Maya')
    .replace(/\bphp\b/gi, 'PHP')
}

function formatPesos(text: string) {
  return text.replace(
    /(?<![\p{L}\p{N}])(?:₱\s*)?(\d[\d,]*(?:\.\d{1,2})?)\s*(?:philippine\s+)?pesos?\b/giu,
    (_match, rawAmount: string) => {
      const amount = Number(rawAmount.replace(/,/g, ''))
      return Number.isFinite(amount) ? `₱${amount.toLocaleString('en-PH', { maximumFractionDigits: 2 })}` : _match
    },
  ).replace(/₱\s+(?=\d)/g, '₱')
}

function isSoftSeparator(value: string) {
  return /^[\s,;:!?."“”'’()[\]{}-]*$/u.test(value)
}

function removeRepeatedPhrases(text: string) {
  let result = text
  let changed = true

  while (changed) {
    changed = false
    const words = Array.from(result.matchAll(new RegExp(WORD_PATTERN, 'gu')))
    const maxPhraseLength = Math.min(4, Math.floor(words.length / 2))

    for (let phraseLength = maxPhraseLength; phraseLength >= 1 && !changed; phraseLength -= 1) {
      for (let first = 0; first + phraseLength * 2 <= words.length; first += 1) {
        const second = first + phraseLength
        let matches = isSoftSeparator(result.slice(words[second - 1].index! + words[second - 1][0].length, words[second].index!))

        for (let offset = 0; matches && offset < phraseLength; offset += 1) {
          if (words[first + offset][0].toLocaleLowerCase() !== words[second + offset][0].toLocaleLowerCase()) {
            matches = false
            break
          }
          if (offset > 0) {
            const firstGap = result.slice(
              words[first + offset - 1].index! + words[first + offset - 1][0].length,
              words[first + offset].index!,
            )
            const secondGap = result.slice(
              words[second + offset - 1].index! + words[second + offset - 1][0].length,
              words[second + offset].index!,
            )
            if (!isSoftSeparator(firstGap) || !isSoftSeparator(secondGap)) matches = false
          }
        }

        if (!matches) continue
        const start = words[second].index!
        const end = words[second + phraseLength - 1].index! + words[second + phraseLength - 1][0].length
        result = `${result.slice(0, start)}${result.slice(end)}`
        changed = true
        break
      }
    }
  }

  return result
}

function capitalizeSentences(text: string) {
  return text
    .replace(/(^|[.!?]\s+)(["'([{“‘]*)([a-z])/gu, (_match, boundary: string, prefix: string, letter: string) =>
      `${boundary}${prefix}${letter.toUpperCase()}`,
    )
    .replace(/\bi\b/g, 'I')
    .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi,
      (month) => `${month[0].toUpperCase()}${month.slice(1).toLowerCase()}`)
}

function keepLatestPaymentClause(text: string) {
  const starts = Array.from(text.matchAll(/\bi\s+can\s+pay\b/gi))
  const paymentStarts = starts.filter((start, index) => {
    const end = starts[index + 1]?.index ?? text.length
    return /\b(?:cash|g\s*cash|gcash|maya|bank\s+transfer|gig\s*coins?|gigcoins?)\b/i.test(
      text.slice(start.index, end),
    )
  })
  if (paymentStarts.length < 2) return text

  const firstStart = paymentStarts[0].index!
  const latestStart = paymentStarts[paymentStarts.length - 1].index!
  const prefix = text.slice(0, firstStart)
    .replace(/\b(?:(?:then|and)\s+)?(?:for\s+the\s+)?payment\s*$/i, '')
    .trimEnd()
  return `${prefix}${prefix ? ' ' : ''}${text.slice(latestStart)}`
}

export function cleanVoiceTranscript(text: string): string {
  let cleaned = normalizeLocalTerms(formatPesos(text))
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([.!?;:])(?=\S)(?!\d)/g, '$1 ')
    .replace(/,(?=\S)(?!\d)/g, ', ')
    .replace(/([.!?])(?:\s*[.!?])+/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')

  cleaned = cleaned.replace(
    /\bi\s+(?:can(?:['’]t|not)|can\s+not)\s+pay(?=\s+(?:(?:via|by|in)\s+)?(?:cash|g\s*cash|gcash|maya|bank\s+transfer)\b)/gi,
    'I can pay',
  )
  cleaned = keepLatestPaymentClause(cleaned)
  cleaned = removeRepeatedPhrases(cleaned).replace(/\s+/g, ' ')

  let previous = ''
  while (previous !== cleaned) {
    previous = cleaned
    cleaned = cleaned
      .replace(/(?:[\s,]+)(?:okay|ok|um|uh|erm|er|ah)[.!?,;:]*$/i, '')
      .replace(/\s+(?:my|your|his|her|our|their)(?=\s+(?:budget|for\s+the\s+location|location|landmark|for\s+the\s+day|day|payment)\b)/gi, '')
      .replace(/\s+(?:my|your|his|her|our|their)(?=[.!?](?:\s|$))/gi, '')
      .replace(/\s+(?:my|your|his|her|our|their)$/i, '')
      .trim()
  }

  cleaned = capitalizeSentences(cleaned.trim())
  if (cleaned && !/[.!?]$/.test(cleaned)) cleaned += '.'
  return cleaned
}
