import type {
  ApplicationStatus,
  CompensationType,
  JobCategory,
  JobPostDTO,
  JobStatus,
  JobTiming,
  PaymentMethod,
  GigsterRateType,
  MerchantCategory,
  PropertyType,
  ServiceCategory,
  StayStatus,
} from '@/types'
import {
  formatManilaDateTime,
  getManilaDateTimeParts,
  MANILA_TIME_ZONE,
  manilaDateKey,
  parseManilaDateTime,
} from '@/lib/date-time'

/** Canonical category/skill labels used by gigs, gigsters, filters and service skills. */
export const CATEGORY_LABELS: Record<JobCategory, string> = {
  ERRANDS_DELIVERY: 'Errands & Delivery',
  HOME_REPAIR: 'Home Repair',
  CLEANING: 'Cleaning',
  EVENTS: 'Events',
  DIGITAL_ADMIN: 'Digital/Admin',
  BEAUTY_GROOMING: 'Beauty & Grooming',
  APPLIANCE_AIRCON: 'Appliance & Aircon Care',
  MOVING_HAULING: 'Moving & Hauling',
  CAREGIVING_PET: 'Caregiving & Pet/Home Sitting',
  TUTORING_LESSONS: 'Tutoring & Lessons',
  PHOTOGRAPHY_MEDIA: 'Photography & Media',
  OTHER: 'Other',
}

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as JobCategory[]

/** Categories a regular gig, gigster service or filter may use. Errands & Delivery is not offered for regular gigs. */
export const GIG_CATEGORIES = CATEGORIES.filter((category) => category !== 'ERRANDS_DELIVERY')

export const MERCHANT_CATEGORY_LABELS: Record<MerchantCategory, string> = {
  FOOD: 'Food',
  DRINKS: 'Drinks',
  RETAIL: 'Retail',
  BAKERY: 'Bakery',
  OTHER: 'Others',
}

export const MERCHANT_CATEGORIES = Object.keys(MERCHANT_CATEGORY_LABELS) as MerchantCategory[]

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  PLUMBING: 'Plumbing',
  AIRCON: 'Aircon',
  ELECTRICAL: 'Electrical',
  CLEANING: 'Cleaning',
  CARPENTRY: 'Carpentry',
  PAINTING: 'Painting',
  APPLIANCE_REPAIR: 'Appliance Repair',
  OTHER: 'Other',
}

export const SERVICE_CATEGORIES = Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]

/** Job-side compensation labels (UI copy for `CompensationType`). */
export const COMPENSATION_TYPE_LABELS: Record<CompensationType, string> = {
  FIXED: 'Per Gig',
  HOURLY: 'Per Hour',
}

/** Ordered list of weekday keys used across the app for availability. */
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

/** Rate type preference labels — shown as a payment-style tag with no peso amounts. */
export const RATE_TYPE_LABELS: Record<GigsterRateType, string> = {
  hourly: 'Per Hour',
  per_gig: 'Per Gig',
  both: 'Per Hour / Per Gig',
}

/** Profile display labels for the preferred rate type. */
export const RATE_TYPE_VIEW_LABELS: Record<GigsterRateType, string> = {
  hourly: 'Hourly',
  per_gig: 'Per gig',
  both: 'Hourly & per gig',
}

/** Formats an ISO timestamp as "MMM YYYY" (e.g. "Nov 2026"). */
export function formatMemberSince(iso?: string | null) {
  if (!iso) return ''
  return formatManilaDateTime(iso, { month: 'short', year: 'numeric' })
}

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  APARTMENT: 'Apartment',
  HOTEL: 'Hotel',
  RESORT: 'Resort',
}

export const PROPERTY_TYPES = Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]

export const STAY_STATUS_LABELS: Record<StayStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Plain "YYYY-MM-DD" to its parts, or null when the value is not a plain date. */
function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return null
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }
}

/** Stay dates in a short form: "Dec 13–14, 2026", "Dec 13 – Jan 2, 2026", or "Dec 30, 2026 – Jan 2, 2027". */
export function formatStayDates(checkIn: string, checkOut: string) {
  const start = parseIsoDate(checkIn)
  const end = parseIsoDate(checkOut)
  if (!start || !end) return `${checkIn} – ${checkOut}`
  const month = (value: number) => SHORT_MONTHS[value - 1] ?? String(value)
  if (start.year === end.year && start.month === end.month) return `${month(start.month)} ${start.day}–${end.day}, ${end.year}`
  if (start.year === end.year) return `${month(start.month)} ${start.day} – ${month(end.month)} ${end.day}, ${end.year}`
  return `${month(start.month)} ${start.day}, ${start.year} – ${month(end.month)} ${end.day}, ${end.year}`
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  GCASH: 'GCash',
  MAYA: 'Maya',
}

export const PAYMENT_METHODS = Object.keys(PAYMENT_LABELS) as PaymentMethod[]

export const TIMING_LABELS: Record<JobTiming, string> = {
  URGENT: 'Today / Urgent',
  SCHEDULED: 'Specific date',
  FLEXIBLE: 'Flexible',
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  INVITED: 'Invited',
  PENDING: 'Pending',
  SCREENING: 'Screening',
  OFFERED: 'Offer',
  ACCEPTED: 'Accepted',
  REJECTED: 'Declined',
  CANCELLED: 'Cancelled',
}

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 0,
})

export const formatPeso = (amount: number) => peso.format(amount)

export function formatPay(amount: number, type: CompensationType) {
  return type === 'HOURLY' ? `${formatPeso(amount)}/hr` : formatPeso(amount)
}

export function timeAgo(iso: string) {
  const date = parseManilaDateTime(iso)
  if (!date) return ''
  const diff = Math.max(0, Date.now() - date.getTime())
  const mins = Math.round(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  return `${days}d ago`
}

const scheduleFormat = new Intl.DateTimeFormat('en-PH', {
  timeZone: MANILA_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function formatSchedule(job: Pick<JobPostDTO, 'timing' | 'scheduledAt'>) {
  if (job.timing === 'URGENT') return 'Today, as soon as possible'
  if (job.timing === 'FLEXIBLE' || !job.scheduledAt) return 'Flexible schedule'
  const date = parseManilaDateTime(job.scheduledAt)
  return date ? scheduleFormat.format(date) : 'Flexible schedule'
}


/** Formats a barangay + city pair cleanly for display (e.g. "Anupul, Bamban, Tarlac"). */
export function formatLocation(barangay: string | null | undefined, city: string | null | undefined) {
  const b = (barangay ?? '').trim()
  const c = (city ?? '').trim()
  if (!b && !c) return ''
  if (!b) return c
  if (!c) return b
  return `${b}, ${c}`
}

export const formatClock = (iso: string) =>
  formatManilaDateTime(iso, { hour: 'numeric', minute: '2-digit' })

export function formatDayLabel(iso: string) {
  const date = parseManilaDateTime(iso)
  if (!date) return ''
  const today = new Date()
  const todayKey = manilaDateKey(today)
  const dateKey = manilaDateKey(date)
  if (dateKey === todayKey) return 'Today'

  const todayParts = getManilaDateTimeParts(today)
  const yesterday = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day) - 24 * 60 * 60 * 1000)
  if (dateKey === manilaDateKey(yesterday)) return 'Yesterday'
  return formatManilaDateTime(date, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** "3 nights" / "1 night" from two ISO dates (checkOut is exclusive). */
export function formatNights(checkIn: string, checkOut: string) {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime()
  const end = new Date(`${checkOut}T00:00:00Z`).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return ''
  const nights = Math.max(0, Math.round((end - start) / 86_400_000))
  return `${nights} ${nights === 1 ? 'night' : 'nights'}`
}

/** "09:00:00" → "9:00 AM"; null/blank/unparseable → null so callers can pick their own fallback. */
export function formatTimeOfDay(time: string | null | undefined) {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? '')
  if (!match) return null
  const hours = Number(match[1])
  if (hours > 23) return null
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`
}

/** Normalizes PH mobile numbers to +63 E.164 for tel:/sms:/viber: links. */
export function toE164(phone: string) {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('63')) return `+${digits}`
  if (digits.startsWith('0')) return `+63${digits.slice(1)}`
  return `+63${digits}`
}
