import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, RotateCcw, Square, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MicPermissionDialog } from '@/components/mic-permission-dialog'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import type { PostJobModalDraft } from '@/context/PostJobModalContext'
import { getManilaDateTimeParts } from '@/lib/date-time'
import { LOCATIONS } from '@/lib/locations'
import { cleanVoiceTranscript } from '@/lib/voice-transcript'
import { openPabiliSheet } from '@/components/rider-order/pabili-sheet'
import { cn } from '@/lib/utils'
import type { JobCategory, JobTiming, PaymentMethod } from '@/types'

interface SpeechRecognitionResultLike {
  readonly 0: { transcript: string }
}

interface SpeechRecognitionResultsLike {
  readonly length: number
  readonly [index: number]: SpeechRecognitionResultLike
}

interface SpeechRecognitionResultEvent extends Event {
  readonly results: SpeechRecognitionResultsLike
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string
}

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  onstart: (() => void) | null
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike
type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

const SIGN_OFF_PATTERN = /\b(?:that['’]s all|that is all|continue to (?:post )?gig|go to gig|yun(?:\s+na)? lang|iyon(?:\s+na)? lang|ayun(?:\s+na)? lang|done|proceed)(?:\s+po)?[.!?,\s]*$/i

function stripTrailingSignOff(transcript: string) {
  return transcript.replace(SIGN_OFF_PATTERN, '').trim().replace(/[.!?,;:]+$/, '').trim()
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const speechWindow = window as SpeechRecognitionWindow
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null
}

export function isSpeechRecognitionSupported() {
  return getSpeechRecognitionConstructor() !== null
}

function inferCategory(transcript: string): JobCategory | undefined {
  const text = transcript.toLowerCase()
  if (/\b(?:clean(?:ing|er)?|housekeep(?:ing)?|maid)\b/.test(text)) return 'CLEANING'
  if (/\b(?:repair|fix(?:ing)?|plumb(?:ing|er)?|electric(?:al|ian)?|aircon|carpent(?:er|ry)?|paint(?:ing)?)\b/.test(text)) return 'HOME_REPAIR'
  if (/\b(?:events?|part(?:y|ies)|wedding|cater(?:ing)?)\b/.test(text)) return 'EVENTS'
  if (/\b(?:digital|admin|encode|data entry|design|website|virtual assistant|typing)\b/.test(text)) return 'DIGITAL_ADMIN'
  if (/\b(?:errands?|deliver(?:y|ies)?|pick[\s-]?up|pabili|buy|grocer(?:y|ies)|shopping)\b/.test(text)) return 'ERRANDS_DELIVERY'
  return undefined
}

const MONTH_NAME_PATTERN = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?'
const MONTH_NUMBERS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
}

interface DateCandidate {
  index: number
  month: number
  day: number
  year?: number
  phrase: string
}

function formatDateKey(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function findExplicitDate(transcript: string): { dateKey: string; phrase: string } | undefined {
  const candidates: DateCandidate[] = []
  const addMatches = (
    pattern: RegExp,
    parse: (match: RegExpExecArray) => Omit<DateCandidate, 'index' | 'phrase'> | undefined,
  ) => {
    let match: RegExpExecArray | null
    while ((match = pattern.exec(transcript)) !== null) {
      const date = parse(match)
      if (date) candidates.push({ ...date, index: match.index, phrase: match[0] })
    }
  }
  const parsedYear = (value?: string) => {
    if (!value) return undefined
    const year = Number(value)
    return value.length <= 2 ? 2000 + year : year
  }

  addMatches(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (match) => ({
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }))
  addMatches(new RegExp(`\\b(${MONTH_NAME_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`, 'gi'), (match) => ({
    year: parsedYear(match[3]),
    month: MONTH_NUMBERS[match[1].slice(0, 3).toLowerCase()],
    day: Number(match[2]),
  }))
  addMatches(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME_PATTERN})(?:,?\\s*(\\d{4}))?\\b`, 'gi'), (match) => ({
    year: parsedYear(match[3]),
    month: MONTH_NUMBERS[match[2].slice(0, 3).toLowerCase()],
    day: Number(match[1]),
  }))
  addMatches(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g, (match) => ({
    year: parsedYear(match[3]),
    month: Number(match[1]),
    day: Number(match[2]),
  }))

  const now = getManilaDateTimeParts(new Date())
  const todayKey = formatDateKey(now.year, now.month, now.day)!
  for (const candidate of candidates.sort((a, b) => a.index - b.index)) {
    let year = candidate.year ?? now.year
    if (candidate.year !== undefined) {
      const dateKey = formatDateKey(year, candidate.month, candidate.day)
      if (dateKey) return { dateKey, phrase: candidate.phrase }
      continue
    }
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const dateKey = formatDateKey(year, candidate.month, candidate.day)
      if (dateKey && dateKey >= todayKey) return { dateKey, phrase: candidate.phrase }
      year += 1
    }
  }
  return undefined
}

function getRelativeDateKey(daysFromToday: number) {
  const now = getManilaDateTimeParts(new Date())
  const relativeDate = new Date(Date.UTC(now.year, now.month - 1, now.day + daysFromToday))
  return formatDateKey(relativeDate.getUTCFullYear(), relativeDate.getUTCMonth() + 1, relativeDate.getUTCDate())
}

function scheduledAtForDate(dateKey: string) {
  const now = getManilaDateTimeParts(new Date())
  const todayKey = formatDateKey(now.year, now.month, now.day)
  const time = dateKey === todayKey
    ? `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')}`
    : '12:00'
  return `${dateKey}T${time}`
}

function inferSchedule(transcript: string): { timing?: JobTiming; scheduledAt?: string } {
  const explicitDate = findExplicitDate(transcript)
  if (explicitDate) return { timing: 'SCHEDULED', scheduledAt: scheduledAtForDate(explicitDate.dateKey) }

  if (/\btomorrow\b/i.test(transcript)) {
    const dateKey = getRelativeDateKey(1)
    return dateKey ? { timing: 'SCHEDULED', scheduledAt: scheduledAtForDate(dateKey) } : {}
  }

  if (/\b(?:today|urgent|asap)\b/i.test(transcript)) return { timing: 'URGENT' }
  return {}
}

function stripDateAndTimeValues(transcript: string) {
  return transcript
    .replace(new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,\\s*\\d{4})?\\b`, 'gi'), ' ')
    .replace(new RegExp(`\\b\\d{1,2}\\s+(?:${MONTH_NAME_PATTERN})(?:\\s+\\d{4})?\\b`, 'gi'), ' ')
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ')
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, ' ')
}

const SPOKEN_NUMBER_VALUES: Record<string, number> = {
  a: 1,
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  isa: 1,
  isang: 1,
  dalawa: 2,
  dalawang: 2,
  tatlo: 3,
  tatlong: 3,
  apat: 4,
  lima: 5,
  limang: 5,
  anim: 6,
  pito: 7,
  pitong: 7,
  walo: 8,
  walong: 8,
  siyam: 9,
  sampu: 10,
  sampung: 10,
}

const SPOKEN_NUMBER_PATTERN = Object.keys(SPOKEN_NUMBER_VALUES)
  .sort((a, b) => b.length - a.length)
  .join('|')
const AMOUNT_TOKEN_PATTERN = `(?:[\\d,]+(?:\\.\\d{1,2})?|${SPOKEN_NUMBER_PATTERN})`

function parseSpokenNumber(value: string, additionalWord?: string) {
  const firstWord = value.toLowerCase()
  const numeric = Number(firstWord.replace(/,/g, ''))
  if (Number.isFinite(numeric)) return numeric

  const firstValue = SPOKEN_NUMBER_VALUES[firstWord]
  if (firstValue === undefined) return undefined
  if (!additionalWord) return firstValue

  const secondValue = SPOKEN_NUMBER_VALUES[additionalWord.toLowerCase()]
  if (secondValue === undefined || firstValue < 20 || firstValue % 10 !== 0 || secondValue >= 10) return undefined
  return firstValue + secondValue
}

function extractBudgetAmount(transcript: string): number | undefined {
  const text = stripDateAndTimeValues(transcript)
  if (/\b(?:sandaan|sangdaan)\b/i.test(text)) return 100

  const scaledAmount = text.match(new RegExp(
    `\\b(${AMOUNT_TOKEN_PATTERN})(?:\\s+(${SPOKEN_NUMBER_PATTERN}))?\\s*(libo|thousands?|k|daan|hundred)\\b`,
    'i',
  ))
  if (scaledAmount) {
    const number = parseSpokenNumber(scaledAmount[1], scaledAmount[2])
    if (number !== undefined) {
      const scale = /^(?:libo|thousands?|k)$/i.test(scaledAmount[3]) ? 1000 : 100
      return number * scale
    }
  }

  const explicitAmount = text.match(/(?:₱|php|pesos?)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:php|pesos?)/i)
  const rawAmount = explicitAmount
    ? explicitAmount[1] ?? explicitAmount[2]
    : text.match(/\b\d[\d,]*(?:\.\d{1,2})?\b/)?.[0]
  if (!rawAmount) return undefined
  const amount = Number(rawAmount.replace(/,/g, ''))
  return Number.isFinite(amount) && amount >= 0 ? amount : undefined
}

function inferPaymentMethods(transcript: string): PaymentMethod[] | undefined {
  const methods: PaymentMethod[] = []
  if (/\bcash\b/i.test(transcript)) methods.push('CASH')
  if (/\bgcash\b/i.test(transcript)) methods.push('GCASH')
  if (/\bmaya\b/i.test(transcript)) methods.push('MAYA')
  return methods.length > 0 ? methods : undefined
}

function inferLocationKey(transcript: string): string | undefined {
  const normalized = transcript.toLowerCase().replace(/\bkulubasa\b/g, 'culubasa')
  const location = LOCATIONS.find(({ barangay }) => normalized.includes(barangay.toLowerCase()))
  return location ? `${location.barangay}|${location.city}` : undefined
}

function findLocationCue(transcript: string) {
  const normalized = transcript.toLowerCase().replace(/\bkulubasa\b/g, 'culubasa')
  const barangay = LOCATIONS.find(({ barangay: name }) => normalized.includes(name.toLowerCase()))
  if (barangay) return `${barangay.barangay}, ${barangay.municipality}`
  if (/\bbamban\b/i.test(transcript)) return 'Bamban, Tarlac'
  if (/\btarlac\b/i.test(transcript)) return 'Tarlac'
  return undefined
}

function stopLandmarkAtClause(value: string) {
  const stopPatterns = [
    /\b(?:for\s+the\s+day|the\s+day|i\s+need(?:\s+it)?\s+by|i\s+need|need\s+by|pay\s+by|budget|pesos?|php|payment|cash|gcash|maya|bank\s+transfer|gig\s*coins?|gigcoins?|negotiable|today|tomorrow|urgent|asap)\b/i,
    /₱/,
    new RegExp(`\\bby\\s+(?:${MONTH_NAME_PATTERN})\\b`, 'i'),
    new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*\\d{4})?\\b`, 'i'),
    /\b\d{4}\b/,
  ]
  const stopIndex = stopPatterns.reduce((earliest, pattern) => {
    const match = pattern.exec(value)
    return match && match.index < earliest ? match.index : earliest
  }, value.length)
  return value.slice(0, stopIndex).trim().replace(/[,;:]+$/, '')
}

function inferLandmark(transcript: string): string | undefined {
  const match = transcript.match(/\b(landmark\s*(?::\s*|is\s+|\s+)|near(?:\s+to)?|beside|next\s+to|in\s+front\s+of|across(?:\s+from)?|behind|tapat(?:\s+ng)?|malapit(?:\s+sa)?|kanto(?:\s+ng)?|tabi(?:\s+ng)?)\s+([^.!?\n;)]+)/i)
  if (match) {
    const relation = match[1].trim()
    const content = stopLandmarkAtClause(match[2])
    const landmark = /^landmark\b/i.test(relation) ? content : `${relation} ${content}`.trim()
    return landmark && !/^(?:near|beside|next to|in front of|across|behind|tapat|malapit|kanto|tabi)$/i.test(landmark)
      ? landmark.replace(/[,.]+$/, '')
      : undefined
  }

  const placeMatch = /\b(?:foundation|school|church|hall|market|store|bridge|highway)\b/i.exec(transcript)
  if (!placeMatch) return undefined
  const precedingText = transcript.slice(0, placeMatch.index)
  const cueContext = precedingText.match(/\b(?:at|by|in|to)\s+((?:the\s+)?(?:[\w'-]+\s+){0,3})$/i)?.[1] ?? ''
  return `${cueContext}${placeMatch[0]}`.trim()
}

function stripDanglingWords(value: string) {
  let result = value.trim()
  const danglingWord = /\s+(?:a|an|the|and|or|to|for|with|then|my|your|his|her|our|their)$/i
  while (danglingWord.test(result)) result = result.replace(danglingWord, '').trimEnd()
  return result
}

function capitalizeSentence(sentence: string) {
  return sentence
    .replace(/^(\s*["'([{“‘]*)([a-z])/i, (_match, prefix: string, first: string) => `${prefix}${first.toUpperCase()}`)
    .replace(/\bi\b/g, 'I')
    .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi, (month) => `${month[0].toUpperCase()}${month.slice(1).toLowerCase()}`)
    .replace(/\bgcash\b/gi, 'GCash')
    .replace(/\bmaya\b/gi, 'Maya')
    .replace(/\bphp\b/gi, 'PHP')
}

function ensureSentenceEnd(sentence: string) {
  const clean = sentence.trim().replace(/[,;:]+$/, '').trimEnd()
  return /[.!?]$/.test(clean) ? clean : `${clean}.`
}

function limitTranscriptLength(formatted: string) {
  if (formatted.length <= 500) return formatted
  let truncated = formatted.slice(0, 499)
  const lastSpace = truncated.lastIndexOf(' ')
  if (lastSpace > 0) truncated = truncated.slice(0, lastSpace)
  truncated = stripDanglingWords(truncated).replace(/[,;:]+$/, '').trimEnd()
  return ensureSentenceEnd(truncated).slice(0, 500)
}

function splitSentences(text: string) {
  const sentences: string[] = []
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    if (!/[.!?]/.test(text[index]) || (index + 1 < text.length && !/\s/.test(text[index + 1]))) continue
    const sentence = text.slice(start, index + 1).trim()
    if (sentence) sentences.push(sentence)
    while (index + 1 < text.length && /\s/.test(text[index + 1])) index += 1
    start = index + 1
  }
  const remainder = text.slice(start).trim()
  if (remainder) sentences.push(remainder)
  return sentences
}

function getTaskClause(transcript: string) {
  const patterns = [
    /\bbudget(?:\s+is)?\b/i,
    /\b(?:for\s+the\s+)?location(?:\s+is)?\b/i,
    /\blandmark\b/i,
    /\b(?:for\s+the\s+)?day\b/i,
    /\bpayment\b/i,
    /\b(?:i\s+need(?:\s+it)?\s+by|need\s+by|pay\s+by)\b/i,
    /\b(?:near(?:\s+to)?|beside|next\s+to|in\s+front\s+of|across(?:\s+from)?|behind|tapat|malapit|kanto|tabi)\b/i,
    new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`, 'i'),
    /\b(?:today|tomorrow|tonight|asap|urgent)\b/i,
  ]
  const end = patterns.reduce((earliest, pattern) => {
    const match = pattern.exec(transcript)
    return match && match.index < earliest ? match.index : earliest
  }, transcript.length)
  return stripDanglingWords(transcript.slice(0, end).trim().replace(/[,. ;:]+$/, ''))
}

function formatTaskSentence(transcript: string) {
  const taskClause = getTaskClause(transcript)
  if (!taskClause) return ''

  const task = capitalizeSentence(taskClause)
  if (/^(?:i['’]?m looking for|i need|i want|i['’]?m hiring|we need)\b/i.test(task)) {
    return ensureSentenceEnd(task)
  }
  if (/^looking for\b/i.test(task)) return ensureSentenceEnd(`I'm ${task}`)
  if (/^need\b/i.test(task)) return ensureSentenceEnd(`I ${task}`)
  const summary = extractDetailsSummary(transcript)
  return summary ? ensureSentenceEnd(`I need ${summary}`) : ensureSentenceEnd(task)
}

function formatDatePhrase(phrase: string) {
  const monthDatePattern = new RegExp(
    `\\b(${MONTH_NAME_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`,
    'i',
  )
  const reverseDatePattern = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAME_PATTERN})(?:,?\\s*(\\d{4}))?\\b`,
    'i',
  )
  const normalized = phrase.replace(monthDatePattern, (_match, month: string, day: string, year?: string) =>
    `${capitalizeSentence(month)} ${Number(day)}${year ? `, ${year}` : ''}`,
  )
  if (normalized !== phrase) return normalized
  return phrase.replace(reverseDatePattern, (_match, day: string, month: string, year?: string) =>
    `${capitalizeSentence(month)} ${Number(day)}${year ? `, ${year}` : ''}`,
  )
}

function capitalizeLandmark(landmark: string) {
  const relationMatch = landmark.match(/^(near(?:\s+to)?|beside|next\s+to|in\s+front\s+of|across(?:\s+from)?|behind|tapat(?:\s+ng)?|malapit(?:\s+sa)?|kanto(?:\s+ng)?|tabi(?:\s+ng)?)\s+(.+)$/i)
  if (!relationMatch) return capitalizeSentence(landmark)
  const relation = relationMatch[1].toLowerCase()
  const place = relationMatch[2]
    .split(/\s+/)
    .map((word) => `${word[0]?.toUpperCase() ?? ''}${word.slice(1).toLowerCase()}`)
    .join(' ')
  return `${relation} ${place}`
}

function joinPaymentMethods(methods: string[]) {
  if (methods.length === 1) return methods[0]
  if (methods.length === 2) return `${methods[0]} or ${methods[1]}`
  return `${methods.slice(0, -1).join(', ')}, or ${methods[methods.length - 1]}`
}

function formatTranscriptAsSentences(transcript: string) {
  const normalized = stripTrailingSignOff(transcript).replace(/\s+/g, ' ')
  const taskSentence = formatTaskSentence(normalized)
  const budgetAmount = extractBudgetAmount(normalized)
  const negotiable = /\bnegotiable\b/i.test(normalized)
  const locationCue = findLocationCue(normalized)
  const landmark = inferLandmark(normalized)
  const explicitDate = findExplicitDate(normalized)
  const dayCue = explicitDate?.phrase ?? getDayCues(normalized)[0]
  const paymentMethods = getPaymentCues(normalized)
  const hasStructuredCue = Boolean(
    budgetAmount !== undefined
    || negotiable
    || locationCue
    || landmark
    || dayCue
    || paymentMethods.length,
  )

  if (hasStructuredCue) {
    const sentences = [taskSentence]
    if (budgetAmount !== undefined) {
      sentences.push(`Budget is ₱${budgetAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })}${negotiable ? ' (negotiable)' : ''}.`)
    } else if (negotiable) {
      sentences.push('Budget is negotiable.')
    }

    if (locationCue || landmark) {
      const locationParts = [locationCue, landmark ? `(${capitalizeLandmark(landmark)})` : ''].filter(Boolean)
      sentences.push(`Location: ${locationParts.join(' ')}.`)
    }

    if (dayCue) sentences.push(`Needed by ${formatDatePhrase(dayCue)}.`)
    if (paymentMethods.length) sentences.push(`I can pay via ${joinPaymentMethods(paymentMethods)}.`)
    return limitTranscriptLength(sentences.filter(Boolean).join(' '))
  }

  const withClauseBoundaries = normalized.replace(
    /[\s,;:]+((?:\bbudget(?:\s+is)?\b|\blocation\s+is\b|\blandmark\b|(?:then\s+)?\bthe\s+(?:day|payment)\b))/gi,
    (_match, clause: string, offset: number, source: string) => {
      const previous = source.slice(0, offset).trimEnd()
      if (!previous) return clause.replace(/^then\s+/i, '')
      const punctuation = /[.!?]$/.test(previous) ? '' : '.'
      return `${punctuation} ${clause.replace(/^then\s+/i, '')}`
    },
  )

  const sentences = splitSentences(withClauseBoundaries)
    .map((sentence) => {
      const ending = sentence.match(/[.!?]+$/)?.[0] ?? ''
      const body = ending ? sentence.slice(0, -ending.length) : sentence
      return ensureSentenceEnd(`${capitalizeSentence(stripDanglingWords(body))}${ending}`)
    })
    .filter((sentence) => sentence.length > 1)
  const formatted = sentences.join(' ')
  if (formatted.length <= 500) return formatted

  let truncated = formatted.slice(0, 499)
  const lastSpace = truncated.lastIndexOf(' ')
  if (lastSpace > 0) truncated = truncated.slice(0, lastSpace)
  truncated = stripDanglingWords(truncated).replace(/[,;:]+$/, '').trimEnd()
  return ensureSentenceEnd(truncated).slice(0, 500)
}

function extractDetailsSummary(transcript: string) {
  const text = stripTrailingSignOff(transcript).replace(/\s+/g, ' ')
  const stopPatterns = [
    /\b(?:budget|location|address|landmark|payment|pay\s+by|cash|gcash|maya|gig\s*coins?|gigcoins?|negotiable|today|tomorrow|urgent|asap|need\s+by|i\s+need\s+it\s+by|near(?:\s+to)?|beside|next\s+to|in\s+front\s+of|across(?:\s+from)?|behind|tapat(?:\s+ng)?|malapit(?:\s+sa)?|kanto(?:\s+ng)?|tabi(?:\s+ng)?)\b/i,
    /₱/,
    new RegExp(`\\bby\\s+(?:${MONTH_NAME_PATTERN})\\b`, 'i'),
    new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*\\d{4})?\\b`, 'i'),
    /\b\d{4}\b/,
  ]
  const stopIndex = stopPatterns.reduce((earliest, pattern) => {
    const match = pattern.exec(text)
    return match && match.index < earliest ? match.index : earliest
  }, text.length)
  return stripDanglingWords(text.slice(0, stopIndex).trim().replace(/[,. ;:]+$/, ''))
    .replace(/^(?:(?:kailangan(?:\s+ko)?(?:\s+ng)?|naghahanap(?:\s+ako)?(?:\s+ng)?|i['’]?m\s+looking\s+for|looking\s+for|i\s+need(?:\s+someone\s+to)?|need\s+someone\s+to)\s+)+/i, '')
    .trim()
}

function getDayCues(transcript: string): string[] {
  const words = transcript.match(/\b(?:today|asap|urgent|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi) ?? []
  const dates = transcript.match(new RegExp(`\\b(?:${MONTH_NAME_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*\\d{4})?\\b`, 'gi')) ?? []
  const reverseDates = transcript.match(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_NAME_PATTERN})(?:,?\\s*\\d{4})?\\b`, 'gi')) ?? []
  const numericDates = transcript.match(/\b(?:\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{4}-\d{1,2}-\d{1,2})\b/g) ?? []
  return [...new Set([...words, ...dates, ...reverseDates, ...numericDates].map((cue) => cue.trim()))]
}

function getPaymentCues(transcript: string): string[] {
  const cues: string[] = []
  if (/\bcash\b/i.test(transcript)) cues.push('Cash')
  if (/\bgcash\b/i.test(transcript)) cues.push('GCash')
  if (/\bmaya\b/i.test(transcript)) cues.push('Maya')
  if (/\bbank\s+transfer\b/i.test(transcript)) cues.push('Bank transfer')
  if (/\bgig\s*coins?\b|\bgigcoins?\b/i.test(transcript)) cues.push('GigCoin')
  return cues
}

function getLiveCueBlocks(transcript: string) {
  const cleanTranscript = stripTrailingSignOff(transcript)
  const detailsSummary = extractDetailsSummary(cleanTranscript)
  const detailsDetected = /\b(?:need|looking for|want|help|hire|task|someone to|developer|programmer|coder|assistant|deliver|pick[\s-]?up|clean|repair|fix|build|paint|design|tutor|teach|wash|mow|weed|drive|transport|queue|fetch|collect|install|assemble|cook|shop|buy|event|service|kailangan(?:\s+ko(?:\s+ng)?)?|naghahanap|magluluto|magluto|nagluluto)\b|\bpa-[a-z]+\b/i.test(`${cleanTranscript} ${detailsSummary}`)
    || inferCategory(detailsSummary) !== undefined
  const budgetAmount = extractBudgetAmount(cleanTranscript)
  const negotiable = /\bnegotiable\b/i.test(cleanTranscript)
  const budgetDetected = budgetAmount !== undefined || negotiable
  const locationCue = findLocationCue(cleanTranscript)
  const landmark = inferLandmark(cleanTranscript)
  const landmarkDetected = Boolean(landmark || /\b(?:landmark|near|beside|next\s+to|in\s+front\s+of|across(?:\s+from)?|behind|tapat|malapit|kanto|tabi|foundation|school|church|hall|market|store|bridge|highway)\b/i.test(cleanTranscript))
  const locationDetected = Boolean(locationCue || /\b(?:address|location|barangay|city|street|road)\b/i.test(cleanTranscript))
  const dayCues = getDayCues(cleanTranscript)
  const paymentCues = getPaymentCues(cleanTranscript)
  const dayPaymentDetected = dayCues.length > 0 || paymentCues.length > 0
  const budgetHint = budgetAmount !== undefined
    ? `Budget: ₱${Math.floor(budgetAmount).toLocaleString('en-US')}${negotiable ? ' · Negotiable' : ''}`
    : negotiable ? 'Budget: Negotiable' : 'Budget: 1500'
  const locationLines = [
    {
      hint: locationCue ? `Location/address: ${locationCue}` : locationDetected ? 'Location/address: address mentioned' : 'Location/address: San Roque, Bamban',
      active: locationDetected,
    },
    {
      hint: landmark ? `Landmark: ${landmark}` : 'Landmark: near ...',
      active: landmarkDetected,
    },
  ]
  const dayPaymentLines = [
    {
      hint: dayCues.length > 0 ? `Day: ${dayCues.join(', ')}` : 'Day: Today, Urgent, December 17, 2026',
      active: dayCues.length > 0,
    },
    {
      hint: paymentCues.length > 0 ? `Payment: ${paymentCues.join(', ')}` : 'Payment: Cash, GCash, Maya',
      active: paymentCues.length > 0,
    },
  ]

  return [
    {
      label: 'Details',
      hint: detailsDetected && detailsSummary
        ? `I need: ${detailsSummary.slice(0, 72)}${detailsSummary.length > 72 ? '…' : ''}`
        : 'I need: details',
      active: detailsDetected,
    },
    { label: 'Budget', hint: budgetHint, active: budgetDetected },
    { label: 'Location / Address', lines: locationLines, active: locationDetected || landmarkDetected },
    { label: 'Day & Payment', lines: dayPaymentLines, active: dayPaymentDetected },
  ]
}

function buildDraft(transcript: string, preserveTranscript = false): PostJobModalDraft {
  const cleanTranscript = stripTrailingSignOff(transcript)
  const detailsSummary = extractDetailsSummary(cleanTranscript)
  const titleSource = detailsSummary || cleanTranscript
  const formattedTitle = capitalizeSentence(stripDanglingWords(titleSource))
  const completeTitle = formattedTitle ? ensureSentenceEnd(formattedTitle) : ''
  const title = completeTitle.length > 80
    ? `${completeTitle.slice(0, 77).trimEnd()}...`
    : completeTitle
  const parsedAmount = extractBudgetAmount(cleanTranscript)
  const schedule = inferSchedule(cleanTranscript)

  return {
    title,
    description: preserveTranscript ? cleanTranscript : formatTranscriptAsSentences(cleanTranscript),
    category: inferCategory(cleanTranscript),
    amount: parsedAmount !== undefined && parsedAmount > 0
      ? String(Math.min(Math.floor(parsedAmount), 999999))
      : undefined,
    timing: schedule.timing,
    scheduledAt: schedule.scheduledAt,
    paymentMethods: inferPaymentMethods(cleanTranscript),
    isNegotiable: /\bnegotiable\b/i.test(cleanTranscript) ? true : undefined,
    locationKey: inferLocationKey(cleanTranscript),
    landmark: inferLandmark(cleanTranscript),
  }
}

function getRecognitionErrorMessage(error: string) {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return 'Microphone access was blocked. Allow microphone access in your browser settings, then try again.'
  }
  if (error === 'audio-capture') {
    return 'We could not access a microphone. Check your device and permissions, then try again.'
  }
  if (error === 'no-speech') {
    return 'We did not catch any speech. Try again when you are ready.'
  }
  if (error === 'network') {
    return 'Speech recognition needs an internet connection. Check your connection and try again.'
  }
  return 'Voice input could not start. Please try again or type your gig details.'
}

export function VoiceToGigSheet({
  open,
  autoStart = false,
  onOpenChange,
  onContinue,
}: {
  open: boolean
  autoStart?: boolean
  onOpenChange: (open: boolean) => void
  onContinue: (draft: PostJobModalDraft) => void
}) {
  const [transcript, setTranscript] = useState('')
  const [isListening, setIsListening] = useState(false)
  const [isStopping, setIsStopping] = useState(false)
  const [speechError, setSpeechError] = useState<string | null>(null)
  const [micBlocked, setMicBlocked] = useState(false)
  const [stoppedDueToSilence, setStoppedDueToSilence] = useState(false)
  const [rawTranscriptPreview, setRawTranscriptPreview] = useState('')
  const [showRawTranscript, setShowRawTranscript] = useState(false)
  const [pabiliPrompt, setPabiliPrompt] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const transcriptPrefixRef = useRef('')
  const transcriptRef = useRef('')
  const rawVoiceTranscriptRef = useRef('')
  const transcriptWasEditedRef = useRef(false)
  const autoStartHandledRef = useRef(false)
  const stopRequestedRef = useRef(false)
  const listeningStatusRef = useRef<HTMLDivElement>(null)

  const clearSilenceTimeout = useCallback(() => {
    if (silenceTimeoutRef.current !== null) {
      clearTimeout(silenceTimeoutRef.current)
      silenceTimeoutRef.current = null
    }
  }, [])

  const stopListening = useCallback((dueToSilence = false) => {
    clearSilenceTimeout()
    const recognition = recognitionRef.current
    if (!recognition || stopRequestedRef.current) return
    stopRequestedRef.current = true
    setStoppedDueToSilence(dueToSilence)
    setIsStopping(true)
    recognition.stop()
    setIsListening(false)
  }, [clearSilenceTimeout])

  const resetSilenceTimeout = useCallback((recognition: SpeechRecognitionLike) => {
    clearSilenceTimeout()
    silenceTimeoutRef.current = setTimeout(() => {
      silenceTimeoutRef.current = null
      if (recognitionRef.current !== recognition || stopRequestedRef.current) return
      stopListening(true)
    }, 5000)
  }, [clearSilenceTimeout, stopListening])

  const abortListening = useCallback(() => {
    clearSilenceTimeout()
    const recognition = recognitionRef.current
    recognitionRef.current = null
    stopRequestedRef.current = false
    if (recognition) recognition.abort()
    setIsListening(false)
    setIsStopping(false)
  }, [clearSilenceTimeout])

  const startListening = useCallback(async () => {
    if (recognitionRef.current) return
    const Recognition = getSpeechRecognitionConstructor()
    if (!Recognition) {
      const message = 'Voice input is not supported in this browser. You can still type your gig details.'
      setSpeechError(message)
      toast.error(message)
      return
    }

    // Prime microphone permission on mobile browsers, where SpeechRecognition
    // may otherwise report "not-allowed" even after the user granted access.
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((track) => track.stop())
      } catch (error) {
        const blocked = error instanceof DOMException
          && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError' || error.name === 'SecurityError')
        const message = blocked
          ? 'Microphone access is blocked. Follow the steps to allow it, then try again.'
          : 'We could not access a microphone. Check your device, then try again.'
        setSpeechError(message)
        setMicBlocked(blocked)
        toast.error('Voice input unavailable', { description: message })
        return
      }
    }

    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = navigator.language || 'en-US'
    transcriptPrefixRef.current = transcript.trim()
    transcriptRef.current = transcript.trim()
    rawVoiceTranscriptRef.current = ''
    transcriptWasEditedRef.current = false
    setRawTranscriptPreview('')
    setShowRawTranscript(false)
    stopRequestedRef.current = false
    setIsStopping(false)
    setStoppedDueToSilence(false)
    recognition.onstart = () => {
      if (recognitionRef.current !== recognition || stopRequestedRef.current) return
      setSpeechError(null)
      setIsStopping(false)
      setIsListening(true)
      resetSilenceTimeout(recognition)
    }
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return
      const spoken: string[] = []
      for (let index = 0; index < event.results.length; index += 1) {
        const phrase = event.results[index][0]?.transcript.trim()
        if (phrase) spoken.push(phrase)
      }
      if (spoken.length > 0 && !stopRequestedRef.current) resetSilenceTimeout(recognition)
      const combined = [transcriptPrefixRef.current, spoken.join(' ')].filter(Boolean).join(' ')
      const signOff = SIGN_OFF_PATTERN.exec(combined)
      const reviewableTranscript = signOff
        ? combined.slice(0, signOff.index).trimEnd()
        : combined
      const nextTranscript = reviewableTranscript.slice(0, 500)
      transcriptRef.current = nextTranscript
      setTranscript(nextTranscript)
      if (signOff) stopListening()
    }
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return
      clearSilenceTimeout()
      recognitionRef.current = null
      stopRequestedRef.current = false
      setIsListening(false)
      setIsStopping(false)
      const rawTranscript = transcriptRef.current
      rawVoiceTranscriptRef.current = rawTranscript
      setRawTranscriptPreview(rawTranscript)
      const cleanTranscript = formatTranscriptAsSentences(cleanVoiceTranscript(rawTranscript)).slice(0, 500)
      transcriptWasEditedRef.current = false
      transcriptRef.current = cleanTranscript
      setTranscript(cleanTranscript)
      if (event.error === 'aborted') return
      if (event.error === 'no-speech') {
        setStoppedDueToSilence(true)
        return
      }
      const message = getRecognitionErrorMessage(event.error)
      setSpeechError(message)
      toast.error('Voice input unavailable', { description: message })
    }
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return
      clearSilenceTimeout()
      recognitionRef.current = null
      stopRequestedRef.current = false
      setIsListening(false)
      setIsStopping(false)
      const rawTranscript = transcriptRef.current
      rawVoiceTranscriptRef.current = rawTranscript
      setRawTranscriptPreview(rawTranscript)
      const cleanTranscript = formatTranscriptAsSentences(cleanVoiceTranscript(rawTranscript)).slice(0, 500)
      transcriptWasEditedRef.current = false
      transcriptRef.current = cleanTranscript
      setTranscript(cleanTranscript)
    }
    recognitionRef.current = recognition
    setIsListening(true)

    try {
      recognition.start()
    } catch (error) {
      clearSilenceTimeout()
      recognitionRef.current = null
      setIsListening(false)
      const message = error instanceof DOMException && error.name === 'NotAllowedError'
        ? getRecognitionErrorMessage('not-allowed')
        : 'Voice input could not start. Please try again or type your gig details.'
      setSpeechError(message)
      toast.error('Voice input unavailable', { description: message })
    }
  }, [clearSilenceTimeout, resetSilenceTimeout, stopListening, transcript])

  useEffect(() => {
    if (open) {
      if (autoStart && !autoStartHandledRef.current) {
        autoStartHandledRef.current = true
        startListening()
      }
      return
    }
    autoStartHandledRef.current = false
    abortListening()
    setTranscript('')
    transcriptRef.current = ''
    rawVoiceTranscriptRef.current = ''
    transcriptWasEditedRef.current = false
    setRawTranscriptPreview('')
    setShowRawTranscript(false)
    setSpeechError(null)
    setStoppedDueToSilence(false)
  }, [abortListening, autoStart, open, startListening])

  useEffect(() => () => abortListening(), [abortListening])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) abortListening()
    onOpenChange(nextOpen)
  }

  function clearTranscript() {
    abortListening()
    setTranscript('')
    transcriptRef.current = ''
    rawVoiceTranscriptRef.current = ''
    transcriptWasEditedRef.current = false
    setRawTranscriptPreview('')
    setShowRawTranscript(false)
    setSpeechError(null)
    setMicBlocked(false)
    setStoppedDueToSilence(false)
  }

  function clearTranscriptThenClose() {
    clearTranscript()
    onOpenChange(false)
  }

  function continueToPost() {
    const text = transcript.trim()
    if (!text) return
    const rawText = rawVoiceTranscriptRef.current || text
    const cleanedText = cleanVoiceTranscript(text)
    const cleanedDraft = buildDraft(cleanedText, transcriptWasEditedRef.current)
    const rawDraft = buildDraft(rawText)
    const draft = {
      ...cleanedDraft,
      rawVoiceTitle: rawDraft.title,
      rawVoiceDescription: rawDraft.description,
    }
    if (draft.category === 'ERRANDS_DELIVERY') {
      setPabiliPrompt(true)
      return
    }
    onContinue(draft)
    onOpenChange(false)
  }

  const cueBlocks = getLiveCueBlocks(transcript)

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        initialFocus={listeningStatusRef}
        className="mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <SheetHeader>
          <SheetTitle>Create a gig with your voice</SheetTitle>
          <SheetDescription>
            Describe what you need, including where or your budget. Review and edit the transcript before continuing.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-3 px-5 pb-5">
          <div ref={listeningStatusRef} tabIndex={-1} className="flex min-h-10 items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2" role="status" aria-live="polite">
            <span className={isListening ? 'size-2 animate-pulse rounded-full bg-destructive' : 'size-2 rounded-full bg-muted-foreground/50'} aria-hidden="true" />
            <span className="text-sm text-muted-foreground">
              {isStopping
                ? 'Finishing transcription…'
                : isListening
                  ? 'Listening — speak naturally.'
                  : stoppedDueToSilence
                    ? 'Stopped due to silence — tap to speak again.'
                    : 'Ready when you are.'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="voice-gig-transcript">Your gig details</Label>
            <Textarea
              id="voice-gig-transcript"
              value={transcript}
              onChange={(event) => {
                if (recognitionRef.current) abortListening()
                setStoppedDueToSilence(false)
                transcriptWasEditedRef.current = true
                transcriptRef.current = event.target.value
                setTranscript(event.target.value)
              }}
              placeholder="For example: I need someone to pick up groceries in Bamban. My budget is ₱500."
              rows={5}
              className="min-h-32 max-h-52 overflow-y-auto"
            />
            {rawTranscriptPreview ? (
              <div className="flex flex-col items-start gap-1">
                <button
                  type="button"
                  className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  aria-expanded={showRawTranscript}
                  onClick={() => setShowRawTranscript((visible) => !visible)}
                >
                  {showRawTranscript ? 'Hide raw transcript' : 'Show raw transcript'}
                </button>
                {showRawTranscript ? (
                  <p className="w-full whitespace-pre-wrap rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    {rawTranscriptPreview}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Gig detail detection">
            {cueBlocks.map((block) => (
              <div
                key={block.label}
                data-active={block.active}
                className={cn(
                  'min-w-0 rounded-xl border p-3 transition-colors duration-200',
                  block.active
                    ? 'border-primary bg-primary/5 shadow-sm dark:bg-primary/10'
                    : 'border-border bg-card',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 text-[11px] font-semibold text-muted-foreground">{block.label}</span>
                  <span
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      block.active ? 'bg-primary' : 'bg-muted-foreground/30',
                    )}
                    aria-hidden="true"
                  />
                </div>
                {block.lines ? (
                  <div className="mt-1 flex flex-col gap-1.5">
                    {block.lines.map((line) => (
                      <div key={line.hint} className="flex items-start gap-1.5">
                        <span
                          className={cn(
                            'mt-1 size-1.5 shrink-0 rounded-full',
                            line.active ? 'bg-primary' : 'bg-muted-foreground/30',
                          )}
                          aria-hidden="true"
                        />
                        <p className={cn(
                          'break-words text-xs leading-snug',
                          line.active ? 'font-semibold text-foreground' : 'text-muted-foreground',
                        )}>
                          {line.hint}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={cn(
                    'mt-1 break-words text-xs leading-snug',
                    block.active ? 'font-semibold text-foreground' : 'text-muted-foreground',
                  )}>
                    {block.hint}
                  </p>
                )}
              </div>
            ))}
          </div>
          {speechError ? <p role="alert" className="text-sm text-destructive">{speechError}</p> : null}

          <div className="flex gap-2">
            <Button
              type="button"
              variant={isListening ? 'destructive' : 'outline'}
              className="min-h-10 flex-1"
              onClick={() => (isListening ? stopListening(false) : startListening())}
              disabled={isStopping}
            >
              {isStopping ? <Mic aria-hidden="true" /> : isListening ? <Square aria-hidden="true" /> : transcript ? <RotateCcw aria-hidden="true" /> : <Mic aria-hidden="true" />}
              {isStopping ? 'Finishing…' : isListening ? 'Stop listening' : transcript ? 'Retry listening' : 'Start listening'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-h-10"
              onClick={clearTranscript}
              disabled={!transcript && !speechError && !isListening && !isStopping}
            >
              <Trash2 aria-hidden="true" />
              Clear
            </Button>
          </div>

          {pabiliPrompt ? (
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3">
              <p className="text-sm font-semibold text-[var(--accent-ink)]">
                This sounds like a Delivery or Pabili order.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Delivery and Pabili are handled by Partner Riders — open the Delivery/Pabili sheet from Tricycle.
              </p>
              <button
                type="button"
                onClick={() => {
                  openPabiliSheet()
                  onOpenChange(false)
                }}
                className="mt-2 inline-flex h-9 items-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground"
              >
                Open Delivery/Pabili
              </button>
            </div>
          ) : null}

          <SheetFooter className="flex-row gap-2 border-t border-border px-0 pb-0">
            <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={clearTranscriptThenClose}>
              Cancel
            </Button>
            <Button type="button" className="min-h-11 flex-1" disabled={!transcript.trim() || isListening || isStopping} onClick={continueToPost}>
              Continue to Post Gig
            </Button>
          </SheetFooter>
        </div>
      </SheetContent>
      <MicPermissionDialog open={micBlocked} onOpenChange={setMicBlocked} onRetry={() => void startListening()} />
    </Sheet>
  )
}
