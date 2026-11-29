import type { Page } from '@/types'
import { getManilaDateTimeParts, parseManilaDateTime } from '@/lib/date-time'

export type ExcelCellValue = string | number | boolean | Date | null

export type AdminReportColumn<T> = {
  header: string
  key: string
  width: number
  numFmt?: string
  value: (row: T) => ExcelCellValue
}

export type AdminWorkbookSheet = {
  name: string
  columns: Array<{
    header: string
    key: string
    width: number
    numFmt?: string
  }>
  rows: ExcelCellValue[][]
}

export type AdminWorkbookSummaryRow = {
  label: string
  value: ExcelCellValue
  numFmt?: string
}

const MAX_EXCEL_CELL_CHARACTERS = 32_000
const DATA_URL_PATTERN = /data:[^,\s]+,/i
const LONG_BASE64_SEGMENT_PATTERN = /[A-Za-z0-9+/_-]{512,}={0,2}/g
function safeExcelCellValue(value: ExcelCellValue): ExcelCellValue {
  if (typeof value !== 'string') return value
  if (DATA_URL_PATTERN.test(value)) return '[embedded data omitted]'
  const withoutBase64 = value.replace(LONG_BASE64_SEGMENT_PATTERN, '[encoded data omitted]')
  if (withoutBase64.length <= MAX_EXCEL_CELL_CHARACTERS) return withoutBase64
  return `${withoutBase64.slice(0, MAX_EXCEL_CELL_CHARACTERS - 12)} [truncated]`
}

export function createAdminWorkbookSheet<T>(
  name: string,
  columns: AdminReportColumn<T>[],
  rows: T[],
): AdminWorkbookSheet {
  return {
    name,
    columns: columns.map(({ header, key, width, numFmt }) => ({ header, key, width, numFmt })),
    rows: rows.map((row) => columns.map((column) => column.value(row))),
  }
}

export function excelDate(value: string | Date | null | undefined): ExcelCellValue {
  if (!value) return null
  const instant = parseManilaDateTime(value)
  if (!instant) return value instanceof Date ? null : value
  const parts = getManilaDateTimeParts(instant)
  return new Date(Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
    parts.millisecond,
  ))
}

export async function exportAdminWorkbook({
  reportName,
  fileName,
  summarySheetName = 'Report Summary',
  summaryRows,
  sheets,
}: {
  reportName: string
  fileName: string
  summarySheetName?: string
  summaryRows: AdminWorkbookSummaryRow[]
  sheets: AdminWorkbookSheet[]
}) {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Kanto Jobs Admin'
  workbook.created = new Date()

  const summary = workbook.addWorksheet(summarySheetName)
  summary.columns = [{ width: 30 }, { width: 64 }]
  summary.mergeCells('A1:B1')
  summary.getCell('A1').value = reportName
  summary.getCell('A1').font = { bold: true, size: 16, color: { argb: 'FF7C2D12' } }
  summary.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFEDD5' } }
  for (const row of summaryRows) {
    const added = summary.addRow([safeExcelCellValue(row.label), safeExcelCellValue(row.value)])
    if (row.numFmt) added.getCell(2).numFmt = row.numFmt
  }
  summary.eachRow((row, rowNumber) => {
    if (rowNumber > 1) row.alignment = { vertical: 'top', wrapText: true }
  })

  for (const sheet of sheets) {
    const worksheet = workbook.addWorksheet(sheet.name)
    worksheet.columns = sheet.columns.map((column) => ({
      header: column.header,
      key: column.key,
      width: column.width,
      style: column.numFmt ? { numFmt: column.numFmt } : undefined,
    }))
    worksheet.addRows(sheet.rows.map((row) => row.map(safeExcelCellValue)))
    worksheet.views = [{ state: 'frozen', ySplit: 1 }]
    if (sheet.columns.length > 0) {
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: sheet.columns.length },
      }
    }
    const header = worksheet.getRow(1)
    header.height = 24
    header.font = { bold: true, color: { argb: 'FF7C2D12' } }
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFEDD5' } }
    header.alignment = { vertical: 'middle', wrapText: true }
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) row.alignment = { vertical: 'top', wrapText: true }
    })
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const now = new Date()
  const manilaNow = getManilaDateTimeParts(now)
  const dateStamp = [
    manilaNow.year,
    String(manilaNow.month).padStart(2, '0'),
    String(manilaNow.day).padStart(2, '0'),
  ].join('-')
  link.href = url
  link.download = `${fileName}-${dateStamp}.xlsx`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export async function exportAdminXlsx<T>({
  reportName,
  fileName,
  filters,
  columns,
  loadPage,
  filterRows,
}: {
  reportName: string
  fileName: string
  filters: Array<[string, string]>
  columns: AdminReportColumn<T>[]
  loadPage: (page: number, size: number) => Promise<Page<T>>
  filterRows?: (rows: T[]) => T[]
}) {
  const pageSize = 100
  const firstPage = await loadPage(0, pageSize)
  const loadedRows = [...firstPage.content]

  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const nextPage = await loadPage(page, pageSize)
    loadedRows.push(...nextPage.content)
  }
  const rows = filterRows ? filterRows(loadedRows) : loadedRows
  if (rows.length === 0) return false

  return exportAdminWorkbook({
    reportName,
    fileName,
    summaryRows: [
      { label: 'Generated at', value: excelDate(new Date()), numFmt: 'mmm d, yyyy h:mm AM/PM' },
      { label: 'Records exported', value: rows.length, numFmt: '#,##0' },
      { label: 'Active filters', value: '' },
      ...filters.map(([label, value]) => ({ label, value })),
    ],
    sheets: [createAdminWorkbookSheet('Data', columns, rows)],
  })
}
