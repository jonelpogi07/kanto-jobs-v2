import { api } from '@/services/api'
import type {
  AdminApplicationDTO,
  AdminGigDTO,
  AdminOverviewDTO,
  AdminReportDTO,
  AdminUserDTO,
  ApplicationStatus,
  BarangayStatsDTO,
  Page,
  ReportStatus,
} from '@/types'
import type { AdminDateRangeValue } from '@/components/admin/AdminDateRangeFilter'
import { describeAdminDateRange, getAdminDateRangeBounds } from '@/components/admin/AdminDateRangeFilter'
import type { AdminTimeRangeValue } from '@/components/admin/AdminTimeRangeFilter'
import { describeAdminTimeRange, filterAdminRecordsByTime } from '@/components/admin/AdminTimeRangeFilter'
import { manilaDateKey, parseManilaDateTime } from '@/lib/date-time'
import {
  APPLICATION_STATUS_LABELS,
  CATEGORY_LABELS,
  COMPENSATION_TYPE_LABELS,
  formatLocation,
  formatSchedule,
  JOB_STATUS_LABELS,
  PAYMENT_LABELS,
  TIMING_LABELS,
} from '@/lib/format'
import {
  createAdminWorkbookSheet,
  excelDate,
  exportAdminWorkbook,
  type AdminReportColumn,
  type AdminWorkbookSummaryRow,
} from '@/lib/admin-xlsx'

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  PENDING: 'Pending',
  APPEALED: 'Appealed',
  REFUNDED: 'Refunded',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
}

async function loadAllPages<T>(loadPage: (page: number, size: number) => Promise<Page<T>>) {
  const pageSize = 100
  const firstPage = await loadPage(0, pageSize)
  const rows = [...firstPage.content]
  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const nextPage = await loadPage(page, pageSize)
    rows.push(...nextPage.content)
  }
  return rows
}

function overviewSummaryRows(
  overview: AdminOverviewDTO,
  generatedAt: Date,
  dateFilter: string,
  timeFilter: string,
): AdminWorkbookSummaryRow[] {
  const rows: AdminWorkbookSummaryRow[] = [
    { label: 'Generated at', value: excelDate(generatedAt), numFmt: 'mmm d, yyyy h:mm AM/PM' },
    { label: 'Date filter applied', value: dateFilter },
    { label: 'Time filter applied', value: timeFilter },
    { label: 'Users — Total', value: overview.totalUsers, numFmt: '#,##0' },
    { label: 'Users — Active', value: overview.activeUsers, numFmt: '#,##0' },
    { label: 'Users — Suspended', value: overview.suspendedUsers, numFmt: '#,##0' },
    { label: 'Users — Clients', value: overview.totalClients, numFmt: '#,##0' },
    { label: 'Users — Gigsters', value: overview.totalGigsters, numFmt: '#,##0' },
    { label: 'Gigs — Total', value: overview.totalGigs, numFmt: '#,##0' },
    { label: 'Gigs — Open', value: overview.openGigs, numFmt: '#,##0' },
    { label: 'Gigs — In progress', value: overview.inProgressGigs, numFmt: '#,##0' },
    { label: 'Gigs — Completed', value: overview.completedGigs, numFmt: '#,##0' },
    { label: 'Gigs — Cancelled', value: overview.cancelledGigs, numFmt: '#,##0' },
    { label: 'Gigs — Merchant orders', value: overview.merchantGigs, numFmt: '#,##0' },
    { label: 'Gigs — Service bookings', value: overview.serviceGigs, numFmt: '#,##0' },
    { label: 'Merchants — Total', value: overview.totalMerchants, numFmt: '#,##0' },
    { label: 'Merchants — Active', value: overview.activeMerchants, numFmt: '#,##0' },
    { label: 'Merchants — Open', value: overview.openMerchants, numFmt: '#,##0' },
    { label: 'Merchants — Pending review', value: overview.pendingMerchants, numFmt: '#,##0' },
    { label: 'Services — Total providers', value: overview.totalServiceProviders, numFmt: '#,##0' },
    { label: 'Services — Active providers', value: overview.activeServiceProviders, numFmt: '#,##0' },
    { label: 'Services — Verified providers', value: overview.verifiedServiceProviders, numFmt: '#,##0' },
    { label: 'Services — Pending review', value: overview.pendingServiceProviders, numFmt: '#,##0' },
    { label: 'Gigs — Urgent today', value: overview.urgentGigsToday, numFmt: '#,##0' },
    { label: 'Applications — Total', value: overview.totalApplications, numFmt: '#,##0' },
  ]

  for (const status of Object.keys(APPLICATION_STATUS_LABELS) as ApplicationStatus[]) {
    rows.push({
      label: `Applications — ${APPLICATION_STATUS_LABELS[status]}`,
      value: overview.applicationsByStatus?.[status] ?? 0,
      numFmt: '#,##0',
    })
  }

  rows.push(
    { label: 'Financial — GigCoins in circulation', value: overview.totalGigCoinsInCirculation, numFmt: '#,##0' },
    { label: 'Financial — Completed gig value (₱)', value: overview.totalCompletedGigValuePhp, numFmt: '₱#,##0.00' },
    { label: 'Disputes — Open reports', value: overview.openReportsCount, numFmt: '#,##0' },
    { label: 'Disputes — Pending appeals', value: overview.pendingAppealsCount, numFmt: '#,##0' },
  )

  return rows
}

function overviewFromRecords(
  users: AdminUserDTO[],
  gigs: AdminGigDTO[],
  applications: AdminApplicationDTO[],
  reports: AdminReportDTO[],
  allTimeOverview: AdminOverviewDTO,
): AdminOverviewDTO {
  const applicationsByStatus: Partial<Record<ApplicationStatus, number>> = {}
  for (const application of applications) {
    applicationsByStatus[application.status] = (applicationsByStatus[application.status] ?? 0) + 1
  }

  const topBarangaysByKey = new Map<string, BarangayStatsDTO>()
  const getBarangay = (barangay: string | null | undefined, city: string | null | undefined) => {
    if (!barangay?.trim()) return null
    const key = `${barangay.trim().toLowerCase()}|${city?.trim().toLowerCase() ?? ''}`
    let row = topBarangaysByKey.get(key)
    if (!row) {
      row = { barangay: barangay.trim(), city: city?.trim() ?? '', userCount: 0, gigCount: 0, completedGigCount: 0 }
      topBarangaysByKey.set(key, row)
    }
    return row
  }

  for (const user of users) {
    const row = getBarangay(user.barangay, user.city)
    if (row) row.userCount += 1
  }
  for (const gig of gigs) {
    const row = getBarangay(gig.barangay, gig.city)
    if (row) {
      row.gigCount += 1
      if (gig.status === 'COMPLETED') row.completedGigCount += 1
    }
  }

  const todayKey = manilaDateKey(new Date())
  const clientIds = new Set(gigs.map((gig) => gig.poster?.id).filter((id): id is number => typeof id === 'number'))
  const gigsterIds = new Set(
    applications
      .map((application) => application.applicantId)
      .filter((id): id is number => typeof id === 'number'),
  )

  return {
    totalUsers: users.length,
    activeUsers: users.filter((user) => user.enabled).length,
    suspendedUsers: users.filter((user) => !user.enabled).length,
    totalClients: clientIds.size,
    totalGigsters: gigsterIds.size,
    pendingTodas: 0,
    pendingTricycleDrivers: 0,
    totalGigs: gigs.length,
    openGigs: gigs.filter((gig) => gig.status === 'OPEN').length,
    inProgressGigs: gigs.filter((gig) => gig.status === 'IN_PROGRESS').length,
    completedGigs: gigs.filter((gig) => gig.status === 'COMPLETED').length,
    cancelledGigs: gigs.filter((gig) => gig.status === 'CANCELLED').length,
    merchantGigs: gigs.filter((gig) => gig.sourceType === 'MERCHANT').length,
    serviceGigs: gigs.filter((gig) => gig.sourceType === 'SERVICE').length,
    totalMerchants: allTimeOverview.totalMerchants,
    activeMerchants: allTimeOverview.activeMerchants,
    openMerchants: allTimeOverview.openMerchants,
    pendingMerchants: allTimeOverview.pendingMerchants,
    totalServiceProviders: allTimeOverview.totalServiceProviders,
    activeServiceProviders: allTimeOverview.activeServiceProviders,
    verifiedServiceProviders: allTimeOverview.verifiedServiceProviders,
    pendingServiceProviders: allTimeOverview.pendingServiceProviders,
    urgentGigsToday: gigs.filter((gig) => {
      const createdAt = parseManilaDateTime(gig.createdAt)
      return gig.status === 'OPEN'
        && gig.timing === 'URGENT'
        && createdAt !== null
        && manilaDateKey(createdAt) === todayKey
    }).length,
    totalApplications: applications.length,
    applicationsByStatus,
    totalGigCoinsInCirculation: users.reduce((total, user) => total + (user.gigCoins ?? 0), 0),
    totalCompletedGigValuePhp: gigs.reduce(
      (total, gig) => total + (gig.status === 'COMPLETED' ? gig.amount ?? 0 : 0),
      0,
    ),
    openReportsCount: reports.filter((report) => report.status === 'PENDING').length,
    pendingAppealsCount: reports.filter((report) => report.status === 'APPEALED').length,
    topBarangays: [...topBarangaysByKey.values()]
      .sort((a, b) => b.userCount - a.userCount || b.gigCount - a.gigCount)
      .slice(0, 10),
  }
}

const userColumns: AdminReportColumn<AdminUserDTO>[] = [
  { header: 'User ID', key: 'id', width: 14, value: (user) => user.id },
  { header: 'Full name', key: 'fullName', width: 28, value: (user) => user.fullName ?? '' },
  { header: 'First name', key: 'firstName', width: 20, value: (user) => user.firstName ?? '' },
  { header: 'Last name', key: 'lastName', width: 20, value: (user) => user.lastName ?? '' },
  { header: 'Email', key: 'email', width: 34, value: (user) => user.email ?? '' },
  { header: 'Role', key: 'role', width: 14, value: (user) => user.role },
  { header: 'Account status', key: 'enabled', width: 18, value: (user) => user.enabled ? 'Active' : 'Suspended' },
  { header: 'Location', key: 'location', width: 32, value: (user) => formatLocation(user.barangay, user.city) },
  { header: 'Has profile photo', key: 'hasProfilePhoto', width: 18, value: (user) => user.profileImage ? 'Yes' : 'No' },
  { header: 'GigCoins', key: 'gigCoins', width: 16, numFmt: '#,##0', value: (user) => user.gigCoins },
  { header: 'Completed gigs', key: 'completedGigs', width: 18, numFmt: '#,##0', value: (user) => user.completedGigs },
  { header: 'Rating average', key: 'ratingAverage', width: 18, numFmt: '0.00', value: (user) => user.ratingAverage },
  { header: 'Joined at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (user) => excelDate(user.createdAt) },
]

const gigColumns: AdminReportColumn<AdminGigDTO>[] = [
  { header: 'Gig ID', key: 'id', width: 14, value: (gig) => gig.id },
  { header: 'Title', key: 'title', width: 34, value: (gig) => gig.title },
  { header: 'Description', key: 'description', width: 56, value: (gig) => gig.description },
  { header: 'Category', key: 'category', width: 24, value: (gig) => CATEGORY_LABELS[gig.category] },
  { header: 'Status', key: 'status', width: 18, value: (gig) => JOB_STATUS_LABELS[gig.status] },
  {
    header: 'Schedule',
    key: 'timing',
    width: 30,
    value: (gig) => gig.timing === 'SCHEDULED' && gig.scheduledAt
      ? `${TIMING_LABELS[gig.timing]} — ${formatSchedule(gig)}`
      : TIMING_LABELS[gig.timing],
  },
  { header: 'Scheduled at', key: 'scheduledAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.scheduledAt) },
  { header: 'Location', key: 'location', width: 32, value: (gig) => formatLocation(gig.barangay, gig.city) },
  { header: 'Landmark', key: 'landmark', width: 32, value: (gig) => gig.landmark ?? '' },
  { header: 'Estimated duration', key: 'estimatedDuration', width: 24, value: (gig) => gig.estimatedDuration ?? '' },
  { header: 'Budget (₱)', key: 'amount', width: 16, numFmt: '₱#,##0.00', value: (gig) => gig.amount },
  { header: 'Compensation type', key: 'compensationType', width: 22, value: (gig) => COMPENSATION_TYPE_LABELS[gig.compensationType] },
  { header: 'Payment methods', key: 'paymentMethods', width: 26, value: (gig) => (gig.paymentMethods ?? []).map((method) => PAYMENT_LABELS[method] ?? method).join(', ') },
  { header: 'Poster ID', key: 'posterId', width: 14, value: (gig) => gig.poster?.id ?? null },
  { header: 'Poster', key: 'posterName', width: 26, value: (gig) => gig.posterName ?? '' },
  { header: 'Poster email', key: 'posterEmail', width: 32, value: (gig) => gig.posterEmail ?? '' },
  { header: 'Poster phone', key: 'posterPhone', width: 20, value: (gig) => gig.posterPhone ?? '' },
  { header: 'Poster account status', key: 'posterEnabled', width: 22, value: (gig) => gig.posterEnabled == null ? '' : gig.posterEnabled ? 'Active' : 'Suspended' },
  { header: 'Assigned gigster', key: 'assignedGigsterName', width: 26, value: (gig) => gig.assignedGigsterName ?? '' },
  { header: 'Assigned gigster email', key: 'assignedGigsterEmail', width: 32, value: (gig) => gig.assignedGigsterEmail ?? '' },
  { header: 'Assigned gigster phone', key: 'assignedGigsterPhone', width: 24, value: (gig) => gig.assignedGigsterPhone ?? '' },
  { header: 'Assignment status', key: 'assignedApplicationStatus', width: 22, value: (gig) => gig.assignedApplicationStatus ? APPLICATION_STATUS_LABELS[gig.assignedApplicationStatus] : '' },
  { header: 'Applicants', key: 'applicantCount', width: 14, numFmt: '#,##0', value: (gig) => gig.applicantCount },
  { header: 'Accepted application ID', key: 'acceptedApplicationId', width: 24, value: (gig) => gig.acceptedApplicationId },
  { header: 'Negotiable', key: 'isNegotiable', width: 14, value: (gig) => gig.isNegotiable ? 'Yes' : 'No' },
  { header: 'Image count', key: 'imageCount', width: 14, value: (gig) => gig.images?.length ?? 0 },
  { header: 'Created at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.createdAt) },
  { header: 'Updated at', key: 'updatedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.updatedAt) },
  { header: 'Report ID', key: 'reportId', width: 14, value: (gig) => gig.reportId ?? null },
  { header: 'Reported at', key: 'reportedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.reportedAt) },
  { header: 'Appeal deadline', key: 'appealDeadline', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.appealDeadline) },
  { header: 'GigCoin refunded', key: 'gigCoinRefunded', width: 18, value: (gig) => gig.gigCoinRefunded == null ? '' : gig.gigCoinRefunded ? 'Yes' : 'No' },
  { header: 'Refunded at', key: 'refundedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (gig) => excelDate(gig.refundedAt) },
]

const applicationColumns: AdminReportColumn<AdminApplicationDTO>[] = [
  { header: 'Application ID', key: 'id', width: 16, value: (application) => application.id },
  { header: 'Gig ID', key: 'gigId', width: 14, value: (application) => application.gigId },
  { header: 'Gig title', key: 'gigTitle', width: 32, value: (application) => application.gigTitle ?? '' },
  { header: 'Gig status', key: 'gigStatus', width: 18, value: (application) => application.gigStatus ? JOB_STATUS_LABELS[application.gigStatus] : '' },
  { header: 'Location', key: 'location', width: 32, value: (application) => formatLocation(application.barangay, application.city) },
  { header: 'Gigster', key: 'applicantName', width: 26, value: (application) => application.applicantName ?? '' },
  { header: 'Gigster ID', key: 'applicantId', width: 14, value: (application) => application.applicantId },
  { header: 'Gigster email', key: 'applicantEmail', width: 32, value: (application) => application.applicantEmail ?? '' },
  { header: 'Client', key: 'posterName', width: 26, value: (application) => application.posterName ?? '' },
  { header: 'Client ID', key: 'posterId', width: 14, value: (application) => application.posterId },
  { header: 'Client email', key: 'posterEmail', width: 32, value: (application) => application.posterEmail ?? '' },
  { header: 'Rate (₱)', key: 'gigAmount', width: 16, numFmt: '₱#,##0.00', value: (application) => application.gigAmount },
  { header: 'Compensation type', key: 'compensationType', width: 22, value: (application) => application.compensationType ? COMPENSATION_TYPE_LABELS[application.compensationType] : '' },
  { header: 'Application status', key: 'status', width: 22, value: (application) => APPLICATION_STATUS_LABELS[application.status] },
  { header: 'Applied at', key: 'createdAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (application) => excelDate(application.createdAt) },
]

const reportColumns: AdminReportColumn<AdminReportDTO>[] = [
  { header: 'Report ID', key: 'id', width: 14, value: (report) => report.id },
  { header: 'Reporter ID', key: 'reporterId', width: 14, value: (report) => report.reporterId },
  { header: 'Gig ID', key: 'jobId', width: 14, value: (report) => report.jobId },
  { header: 'Application ID', key: 'applicationId', width: 18, value: (report) => report.applicationId },
  { header: 'Gig title', key: 'jobTitle', width: 32, value: (report) => report.jobTitle ?? '' },
  { header: 'Reporter', key: 'reporterName', width: 26, value: (report) => report.reporterName ?? '' },
  { header: 'Target user ID', key: 'targetUserId', width: 18, value: (report) => report.targetUserId },
  { header: 'Target', key: 'targetName', width: 26, value: (report) => report.targetName ?? '' },
  { header: 'Report type', key: 'type', width: 18, value: (report) => report.type === 'CHAT_REPORT' ? 'Chat Report' : 'Gig Report' },
  { header: 'Chat thread ID', key: 'chatThreadId', width: 18, value: (report) => report.chatThreadId ?? '' },
  { header: 'Reason', key: 'reason', width: 48, value: (report) => report.reason },
  { header: 'Reporter details', key: 'note', width: 40, value: (report) => report.note ?? '' },
  { header: 'Chat excerpt', key: 'chatSnapshot', width: 64, value: (report) => report.chatSnapshot ?? '' },
  { header: 'Admin note', key: 'adminNote', width: 40, value: (report) => report.adminNote ?? '' },
  { header: 'Status', key: 'status', width: 18, value: (report) => REPORT_STATUS_LABELS[report.status] },
  { header: 'Reported at', key: 'reportedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.reportedAt) },
  { header: 'Appeal filed at', key: 'appealedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.appealedAt) },
  { header: 'Appeal reason', key: 'appealReason', width: 48, value: (report) => report.appealReason ?? '' },
  { header: 'Appeal status', key: 'appealStatus', width: 18, value: (report) => report.appealStatus ?? '' },
  { header: 'Appeal deadline', key: 'appealDeadline', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.appealDeadline) },
  { header: 'Refunded', key: 'refunded', width: 14, value: (report) => report.refunded ? 'Yes' : 'No' },
  { header: 'Refunded at', key: 'refundedAt', width: 24, numFmt: 'mmm d, yyyy h:mm AM/PM', value: (report) => excelDate(report.refundedAt) },
]

export async function loadAdminOverviewReportData(
  dateRange: AdminDateRangeValue,
  timeRange: AdminTimeRangeValue,
) {
  const dateBounds = getAdminDateRangeBounds(dateRange)
  const allTime = dateRange.preset === 'ALL_TIME' && timeRange.preset === 'ALL_DAY'
  const [allTimeOverview, users, gigs, applications, reports] = await Promise.all([
    api.admin.overview(),
    loadAllPages((page, size) => api.admin.users({ ...dateBounds, page, size })),
    loadAllPages((page, size) => api.admin.gigs({ ...dateBounds, page, size })),
    loadAllPages((page, size) => api.admin.applications({ ...dateBounds, page, size })),
    loadAllPages((page, size) => api.admin.reports({ ...dateBounds, page, size })),
  ])
  const filteredUsers = filterAdminRecordsByTime(users, timeRange, (user) => user.createdAt)
  const filteredGigs = filterAdminRecordsByTime(gigs, timeRange, (gig) => gig.createdAt)
  const filteredApplications = filterAdminRecordsByTime(applications, timeRange, (application) => application.createdAt)
  const filteredReports = filterAdminRecordsByTime(reports, timeRange, (report) => report.reportedAt)
  const scopedOverview = allTime ? allTimeOverview : overviewFromRecords(
    filteredUsers,
    filteredGigs,
    filteredApplications,
    filteredReports,
    allTimeOverview,
  )
  return {
    overview: scopedOverview,
    users: filteredUsers,
    gigs: filteredGigs,
    applications: filteredApplications,
    reports: filteredReports,
  }
}

export async function exportAdminOverviewReport(
  dateRange: AdminDateRangeValue,
  timeRange: AdminTimeRangeValue,
  data?: Awaited<ReturnType<typeof loadAdminOverviewReportData>>,
) {
  const reportData = data ?? await loadAdminOverviewReportData(dateRange, timeRange)
  const { overview, users, gigs, applications, reports } = reportData
  const summaryRows = overviewSummaryRows(
    overview,
    new Date(),
    describeAdminDateRange(dateRange),
    describeAdminTimeRange(timeRange),
  )
  summaryRows.push(
    { label: 'Records exported — Users', value: users.length, numFmt: '#,##0' },
    { label: 'Records exported — Gigs', value: gigs.length, numFmt: '#,##0' },
    { label: 'Records exported — Applications', value: applications.length, numFmt: '#,##0' },
    { label: 'Records exported — Disputes', value: reports.length, numFmt: '#,##0' },
  )

  return exportAdminWorkbook({
    reportName: 'Kanto Jobs Admin Overview Report',
    fileName: 'kanto-jobs-overview-report',
    summarySheetName: 'Overview',
    summaryRows,
    sheets: [
      createAdminWorkbookSheet('Users', userColumns, users),
      createAdminWorkbookSheet('Gigs', gigColumns, gigs),
      createAdminWorkbookSheet('Applications', applicationColumns, applications),
      createAdminWorkbookSheet('Disputes', reportColumns, reports),
      createAdminWorkbookSheet(
        'Top Barangays',
        [
          { header: 'Barangay', key: 'barangay', width: 28, value: (row: AdminOverviewDTO['topBarangays'][number]) => row.barangay },
          { header: 'City', key: 'city', width: 28, value: (row: AdminOverviewDTO['topBarangays'][number]) => row.city },
          { header: 'Users', key: 'users', width: 14, numFmt: '#,##0', value: (row: AdminOverviewDTO['topBarangays'][number]) => row.userCount },
          { header: 'Gigs', key: 'gigs', width: 14, numFmt: '#,##0', value: (row: AdminOverviewDTO['topBarangays'][number]) => row.gigCount },
          { header: 'Completed gigs', key: 'completedGigs', width: 20, numFmt: '#,##0', value: (row: AdminOverviewDTO['topBarangays'][number]) => row.completedGigCount },
        ],
        overview.topBarangays,
      ),
    ],
  })
}
