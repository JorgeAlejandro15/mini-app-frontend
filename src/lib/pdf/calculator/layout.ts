import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { CalculatorMode } from '../../../features/calculator/types'
import { formatMoney } from '../../money/format'
import { buildColumns, leftEdge, rightEdge } from '../grid'
import { fitText, pdfSafeText } from '../text'
import type { CalculatorReport, SummaryRow } from './types'
export { PDF_FILE_NAMES } from './types'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const HEADER_HEIGHT = 84
const ROW_HEIGHT = 18
const ROW_HEIGHT_MIXED = 20
const PADDING = 6
const FOOTER_Y = 44
const RESERVED = 130

const INK = rgb(0x10 / 255, 0x1a / 255, 0x2c / 255)
const MUTED = rgb(0x5a / 255, 0x69 / 255, 0x84 / 255)
const BRAND = rgb(0x1f / 255, 0x47 / 255, 0xe0 / 255)
const BRAND_SOFT = rgb(0xe8 / 255, 0xee / 255, 0xff / 255)
const POSITIVE = rgb(0x0b / 255, 0x8f / 255, 0x6b / 255)
const POSITIVE_SOFT = rgb(0xe4 / 255, 0xf7 / 255, 0xef / 255)
const DANGER = rgb(0xc4 / 255, 0x32 / 255, 0x3f / 255)
const DANGER_SOFT = rgb(0xfd / 255, 0xea / 255, 0xec / 255)
const LINE = rgb(0xdd / 255, 0xe4 / 255, 0xf0 / 255)
const ROW_TINT = rgb(0xf4 / 255, 0xf7 / 255, 0xfc / 255)
const WHITE = rgb(1, 1, 1)

const COLUMNS = [
  { key: 'name', fraction: 0.4 },
  { key: 'quantity', fraction: 0.075 },
  { key: 'unitCost', fraction: 0.175 },
  { key: 'salePrice', fraction: 0.175 },
  { key: 'total', fraction: 0.175 },
] as const

const TITLES: Record<CalculatorMode, string> = {
  commerce: 'INFORME DE PRECIOS · COMERCIO',
  production: 'INFORME DE PRECIOS · PRODUCCIÓN',
  services: 'INFORME DE PRECIOS · SERVICIOS',
}

export function reportTitle(mode: CalculatorMode): string {
  return TITLES[mode]
}

export function formatReportDate(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getUTCFullYear()}`
}

export function sanitizeReportText(text: string): string {
  return pdfSafeText(text)
}

function drawRight(
  page: PDFPage,
  text: string,
  xRight: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK,
): void {
  const safe = sanitizeReportText(text)
  page.drawText(safe, {
    x: xRight - font.widthOfTextAtSize(safe, size),
    y,
    size,
    font,
    color,
  })
}

function currencyCaption(report: CalculatorReport): string {
  const { singleCurrency, items } = report.session
  if (singleCurrency) return `Moneda de los cálculos: ${singleCurrency}`
  const codes = Array.from(new Set(items.map((item) => item.currency)))
  return `Monedas: ${codes.join(', ')} · totales en USD`
}

function drawHeader(
  page: PDFPage,
  regular: PDFFont,
  bold: PDFFont,
  title: string,
  currency: string,
): number {
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - HEADER_HEIGHT,
    width: PAGE_WIDTH,
    height: HEADER_HEIGHT,
    color: BRAND,
  })
  page.drawText('QvaTools', { x: MARGIN, y: PAGE_HEIGHT - 38, size: 20, font: bold, color: WHITE })
  page.drawText(title, { x: MARGIN, y: PAGE_HEIGHT - 62, size: 10, font: regular, color: WHITE })
  page.drawText(sanitizeReportText(currency), {
    x: MARGIN,
    y: PAGE_HEIGHT - 78,
    size: 8,
    font: regular,
    color: WHITE,
  })
  return PAGE_HEIGHT - HEADER_HEIGHT - 26
}

function drawTableHeader(page: PDFPage, bold: PDFFont, y: number): void {
  const columns = buildColumns(MARGIN, CONTENT_WIDTH, COLUMNS)
  page.drawRectangle({
    x: MARGIN,
    y: y - 7,
    width: CONTENT_WIDTH,
    height: 24,
    color: BRAND_SOFT,
  })
  page.drawText('Concepto', {
    x: leftEdge(columns.name, PADDING),
    y,
    size: 8,
    font: bold,
    color: INK,
  })
  drawRight(page, 'Cant.', rightEdge(columns.quantity, PADDING), y, bold, 8)
  drawRight(page, 'Coste u.', rightEdge(columns.unitCost, PADDING), y, bold, 8)
  drawRight(page, 'Precio u.', rightEdge(columns.salePrice, PADDING), y, bold, 8)
  drawRight(page, 'Total', rightEdge(columns.total, PADDING), y, bold, 8)
}

function drawLedgerRow(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  valueRight: number,
  y: number,
  regular: PDFFont,
): void {
  page.drawText(sanitizeReportText(label), { x, y, size: 9, font: regular, color: MUTED })
  drawRight(page, value, valueRight, y, regular, 9)
}

export async function renderPdf(
  report: CalculatorReport,
  summaryRows: SummaryRow[],
): Promise<Uint8Array> {
  const document = await PDFDocument.create()
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)
  const mixed = !report.session.singleCurrency
  const currency = mixed ? 'USD' : report.session.singleCurrency!
  const caption = currencyCaption(report)
  const columns = buildColumns(MARGIN, CONTENT_WIDTH, COLUMNS)
  const valueRight = rightEdge(columns.total, PADDING)
  const summaryX = MARGIN + CONTENT_WIDTH * 0.52
  const rowHeight = mixed ? ROW_HEIGHT_MIXED : ROW_HEIGHT

  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  let headerY = drawHeader(page, regular, bold, reportTitle(report.mode), caption)
  drawTableHeader(page, bold, headerY)
  let y = headerY - 18

  for (const [index, item] of report.session.items.entries()) {
    if (y < FOOTER_Y + RESERVED) {
      page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
      headerY = drawHeader(page, regular, bold, reportTitle(report.mode), caption)
      drawTableHeader(page, bold, headerY)
      y = headerY - 18
    }
    if (index % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - 5,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: ROW_TINT,
      })
    }
    const name = fitText(
      sanitizeReportText(item.name || 'Concepto'),
      regular,
      8,
      columns.name.width - PADDING * 2,
      1,
    )[0] ?? ''
    page.drawText(name, { x: leftEdge(columns.name, PADDING), y, size: 8, font: regular, color: INK })
    if (mixed) {
      page.drawText(sanitizeReportText(item.currency), {
        x: leftEdge(columns.name, PADDING),
        y: y - 11,
        size: 7,
        font: regular,
        color: MUTED,
      })
    }
    drawRight(page, String(item.quantity), rightEdge(columns.quantity, PADDING), y, regular, 8)
    drawRight(page, formatMoney(item.totalUnitCost, item.currency), rightEdge(columns.unitCost, PADDING), y, regular, 8)
    drawRight(page, formatMoney(item.salePrice, item.currency), rightEdge(columns.salePrice, PADDING), y, regular, 8)
    drawRight(page, formatMoney(item.totalRevenue, item.currency), valueRight, y, regular, 8)
    y -= rowHeight
  }

  const tableBottom = y + rowHeight - 5
  page.drawLine({
    start: { x: MARGIN, y: tableBottom },
    end: { x: MARGIN + CONTENT_WIDTH, y: tableBottom },
    thickness: 0.5,
    color: LINE,
  })

  if (y < FOOTER_Y + RESERVED) {
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawHeader(page, regular, bold, reportTitle(report.mode), caption)
    y = PAGE_HEIGHT - HEADER_HEIGHT - 44
  }

  y -= 16
  if (summaryRows.length > 0) {
    page.drawLine({
      start: { x: summaryX, y: y + 8 },
      end: { x: valueRight, y: y + 8 },
      thickness: 0.5,
      color: LINE,
    })
    for (const row of summaryRows) {
      page.drawText(sanitizeReportText(row.label), {
        x: summaryX,
        y,
        size: 8,
        font: regular,
        color: MUTED,
      })
      drawRight(page, row.value, valueRight, y, regular, 8)
      y -= 14
    }
  }

  y -= 8
  const { summary } = report.session
  const hasCostRow = summaryRows.some((row) => row.label.startsWith('Coste total'))
  if (!hasCostRow) {
    drawLedgerRow(page, mixed ? 'Coste total (USD)' : 'Coste total', formatMoney(mixed ? summary.totalCostUsd : summary.totalCost, currency), summaryX, valueRight, y, regular)
    y -= 15
  }
  drawLedgerRow(page, 'Ingresos', formatMoney(mixed ? summary.totalRevenueUsd : summary.totalRevenue, currency), summaryX, valueRight, y, regular)
  y -= 15

  const bandBottom = y - 54
  const profit = mixed ? summary.totalProfitUsd : summary.totalProfit
  const negative = profit.isNegative()
  const bandSoft = negative ? DANGER_SOFT : POSITIVE_SOFT
  const bandInk = negative ? DANGER : POSITIVE
  page.drawRectangle({
    x: summaryX,
    y: bandBottom,
    width: valueRight + PADDING - summaryX,
    height: 44,
    color: bandSoft,
  })
  page.drawText('BENEFICIO TOTAL', {
    x: summaryX + 12,
    y: bandBottom + 26,
    size: 10,
    font: bold,
    color: bandInk,
  })
  drawRight(
    page,
    formatMoney(profit, currency),
    valueRight,
    bandBottom + 9,
    bold,
    14,
    bandInk,
  )

  const pages = document.getPages()
  const total = pages.length
  for (const [index, sheet] of pages.entries()) {
    sheet.drawLine({
      start: { x: MARGIN, y: 62 },
      end: { x: MARGIN + CONTENT_WIDTH, y: 62 },
      thickness: 0.5,
      color: LINE,
    })
    sheet.drawText(`Generado con QvaTools · ${formatReportDate(report.generatedAt)}`, {
      x: MARGIN,
      y: FOOTER_Y,
      size: 8,
      font: regular,
      color: MUTED,
    })
    drawRight(sheet, `Página ${index + 1} de ${total}`, MARGIN + CONTENT_WIDTH, FOOTER_Y, regular, 8, MUTED)
  }

  return document.save()
}
