/**
 * Legal document version. Bump this together with the text of the Terms, Privacy,
 * Guidelines and Refund pages; every user must accept the new version again.
 * Must match LegalConstants.CURRENT_LEGAL_VERSION in the backend.
 */
export const LEGAL_VERSION = '2026-12-12'

/** Owner-supplied support address shown on the Help page and in legal pages. */
export const SUPPORT_EMAIL = 'jonelmaniego153@gmail.com'

export const LEGAL_LINKS = [
  { to: '/terms', label: 'Terms' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/guidelines', label: 'Guidelines' },
  { to: '/refunds', label: 'Refunds' },
  { to: '/help', label: 'Help' },
] as const

/** Reasons a user can pick when reporting a user or a listing. Mirrors ReportService.TARGET_REPORT_REASONS. */
export const TARGET_REPORT_REASONS = [
  'SPAM',
  'SCAM',
  'HARASSMENT',
  'INAPPROPRIATE',
  'FAKE_LISTING',
  'OTHER',
] as const

export type TargetReportReason = (typeof TARGET_REPORT_REASONS)[number]

export const TARGET_REPORT_REASON_LABELS: Record<TargetReportReason, string> = {
  SPAM: 'Spam or repeated ads',
  SCAM: 'Scam or fraud',
  HARASSMENT: 'Harassment or threats',
  INAPPROPRIATE: 'Inappropriate content',
  FAKE_LISTING: 'Fake listing or fake profile',
  OTHER: 'Something else',
}
