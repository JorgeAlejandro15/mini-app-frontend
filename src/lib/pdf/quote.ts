import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import {
  businessName,
  clientPdfLines,
  quoteRows,
  sellerLines,
} from '../../features/quote/lib/document'
import type { Quote, QuoteCalculation } from '../../features/quote/types'
import { formatMoney } from '../money/format'
import { formatPdfDate } from './footer'
import { fitText } from './text'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const HEADER_HEIGHT = 96
const TABLE_TOP_FIRST_PAGE = PAGE_HEIGHT - 215
const TABLE_TOP_CONTINUATION = PAGE_HEIGHT - HEADER_HEIGHT - 32
const ROW_HEIGHT = 24
const WRAP_LEADING = 12
const MAX_DESCRIPTION_LINES = 3
const TABLE_HEADER_GAP = 32
const CONTENT_BOTTOM = 96
const FOOTER_LINE_Y = 68
const FOOTER_TEXT_Y = 50
const TOTALS_GAP = 18
const TOTALS_ROW_HEIGHT = 18
const TOTAL_BAND_OFFSET = 12
const TOTAL_BAND_HEIGHT = 38
const CONDITIONS_DIVIDER_GAP = 12
const CONDITIONS_TEXT_GAP = 16

const INK = rgb(0x10 / 255, 0x1a / 255, 0x2c / 255)
const MUTED = rgb(0x5a / 255, 0x69 / 255, 0x84 / 255)
const BRAND = rgb(0x1f / 255, 0x47 / 255, 0xe0 / 255)
const POSITIVE = rgb(0x0b / 255, 0x8f / 255, 0x6b / 255)
const POSITIVE_SOFT = rgb(0xe4 / 255, 0xf7 / 255, 0xef / 255)
const LINE = rgb(0xdd / 255, 0xe4 / 255, 0xf0 / 255)
const ROW_TINT = rgb(0xf4 / 255, 0xf7 / 255, 0xfc / 255)
const WHITE = rgb(1, 1, 1)

function drawRight(
  page: PDFPage,
  text: string,
  xRight: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK,
) {
  page.drawText(text, {
    x: xRight - font.widthOfTextAtSize(text, size),
    y,
    size,
    font,
    color,
  })
}

function drawLines(
  page: PDFPage,
  lines: string[],
  x: number,
  startY: number,
  leading: number,
  font: PDFFont,
  size: number,
  color = INK,
): number {
  let y = startY
  for (const line of lines) {
    page.drawText(line, { x, y, size, font, color })
    y -= leading
  }
  return y
}

export async function generateQuotePdf(input: {
  quote: Quote
  calculation: QuoteCalculation
  generatedAt: Date
}): Promise<Uint8Array> {
  const { quote, calculation, generatedAt } = input
  const document = await PDFDocument.create()
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)

  function drawBrandHeader(page: PDFPage) {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - HEADER_HEIGHT,
      width: PAGE_WIDTH,
      height: HEADER_HEIGHT,
      color: BRAND,
    })
    page.drawText(
      fitText(businessName(quote, 'Tu negocio'), bold, 20, CONTENT_WIDTH, 1)[0] ?? 'Cotización',
      {
        x: MARGIN,
        y: PAGE_HEIGHT - 48,
        size: 20,
        font: bold,
        color: WHITE,
      },
    )
    page.drawText(`COTIZACIÓN · ${quote.currency}`, {
      x: MARGIN,
      y: PAGE_HEIGHT - 70,
      size: 10,
      font: regular,
      color: WHITE,
    })
  }

  function drawTableHeader(page: PDFPage, headerY: number) {
    page.drawRectangle({
      x: MARGIN,
      y: headerY - 6,
      width: CONTENT_WIDTH,
      height: 26,
      color: LINE,
    })
    page.drawText('Producto', { x: MARGIN + 8, y: headerY + 2, size: 9, font: bold, color: INK })
    drawRight(page, 'Cant.', MARGIN + 320, headerY + 2, bold, 9, INK)
    drawRight(page, 'P. unitario', MARGIN + 405, headerY + 2, bold, 9, INK)
    drawRight(page, 'Subtotal', PAGE_WIDTH - MARGIN - 8, headerY + 2, bold, 9, INK)
  }

  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawBrandHeader(page)

  // Vendedor y cliente (solo en la primera página)
  const blockY = PAGE_HEIGHT - 130
  const seller = sellerLines(quote)
    .map((line) => fitText(line, regular, 9, 220, 1)[0])
    .filter(Boolean)
    .slice(0, 4)
  drawLines(page, seller, MARGIN, blockY, 14, regular, 9, MUTED)

  const client = clientPdfLines(quote)
    .map((line) => fitText(line, regular, 9, 237, 1)[0])
    .filter(Boolean)
    .slice(0, 4)
  if (client.length > 0) {
    page.drawText('PARA', { x: PAGE_WIDTH / 2 + 12, y: blockY, size: 8, font: bold, color: MUTED })
    drawLines(page, client, PAGE_WIDTH / 2 + 12, blockY - 14, 14, regular, 9, INK)
  }

  drawTableHeader(page, TABLE_TOP_FIRST_PAGE)
  let y = TABLE_TOP_FIRST_PAGE - TABLE_HEADER_GAP

  function openTablePage(): PDFPage {
    const next = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawBrandHeader(next)
    drawTableHeader(next, TABLE_TOP_CONTINUATION)
    y = TABLE_TOP_CONTINUATION - TABLE_HEADER_GAP
    return next
  }

  function openSummaryPage(): PDFPage {
    const next = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawBrandHeader(next)
    y = TABLE_TOP_CONTINUATION
    return next
  }

  for (const [index, line] of calculation.lines.entries()) {
    const wrapped = fitText(
      line.description || 'Producto',
      regular,
      9,
      240,
      MAX_DESCRIPTION_LINES,
    )
    const descriptionLines = wrapped.length > 0 ? wrapped : ['Producto']
    const rowHeight = ROW_HEIGHT + (descriptionLines.length - 1) * WRAP_LEADING
    if (y - rowHeight < CONTENT_BOTTOM) {
      page = openTablePage()
    }
    if (index % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y + 18 - rowHeight,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: ROW_TINT,
      })
    }
    page.drawText(descriptionLines[0], { x: MARGIN + 8, y, size: 9, font: regular, color: INK })
    drawRight(page, String(line.quantity), MARGIN + 320, y, regular, 9, INK)
    drawRight(page, formatMoney(line.unitPrice, quote.currency), MARGIN + 405, y, regular, 9, INK)
    drawRight(
      page,
      formatMoney(line.lineSubtotal, quote.currency),
      PAGE_WIDTH - MARGIN - 8,
      y,
      regular,
      9,
      INK,
    )
    if (descriptionLines.length > 1) {
      drawLines(
        page,
        descriptionLines.slice(1),
        MARGIN + 8,
        y - WRAP_LEADING,
        WRAP_LEADING,
        regular,
        8,
        MUTED,
      )
    }
    y -= rowHeight
  }

  if (calculation.lines.length === 0) {
    page.drawText('Sin productos', { x: MARGIN + 8, y, size: 9, font: regular, color: MUTED })
    y -= ROW_HEIGHT
  }

  // Totales y condiciones
  const rows = quoteRows(calculation).filter((row) => row.label !== 'Total')
  const conditions = quote.conditions.trim()
  // Desde el inicio del bloque hasta el borde inferior de la banda del total hay
  // TOTALS_GAP + filas * TOTALS_ROW_HEIGHT + TOTAL_BAND_OFFSET * 2; con condiciones
  // se reserva además el divisor y el espacio hasta su primera línea.
  const totalsHeight =
    TOTALS_GAP +
    rows.length * TOTALS_ROW_HEIGHT +
    TOTAL_BAND_OFFSET * 2 +
    (conditions ? CONDITIONS_DIVIDER_GAP + CONDITIONS_TEXT_GAP : 0)
  if (y - totalsHeight < CONTENT_BOTTOM) {
    page = openSummaryPage()
  }

  y -= TOTALS_GAP
  const totalsX = PAGE_WIDTH - MARGIN - 200
  for (const row of rows) {
    page.drawText(row.label, { x: totalsX, y, size: 9, font: regular, color: MUTED })
    const amount = formatMoney(row.value, quote.currency)
    drawRight(
      page,
      row.label === 'Descuento' ? `-${amount}` : amount,
      PAGE_WIDTH - MARGIN - 8,
      y,
      regular,
      9,
      INK,
    )
    y -= TOTALS_ROW_HEIGHT
  }
  y -= TOTAL_BAND_OFFSET

  page.drawRectangle({
    x: totalsX - 12,
    y: y - TOTAL_BAND_OFFSET,
    width: 212,
    height: TOTAL_BAND_HEIGHT,
    color: POSITIVE_SOFT,
  })
  page.drawText('TOTAL', { x: totalsX, y, size: 10, font: bold, color: POSITIVE })
  drawRight(
    page,
    formatMoney(calculation.total, quote.currency),
    PAGE_WIDTH - MARGIN - 16,
    y,
    bold,
    14,
    POSITIVE,
  )

  if (conditions) {
    const dividerY = y - TOTAL_BAND_OFFSET - CONDITIONS_DIVIDER_GAP
    page.drawLine({
      start: { x: MARGIN, y: dividerY },
      end: { x: MARGIN + CONTENT_WIDTH, y: dividerY },
      thickness: 0.5,
      color: LINE,
    })
    const startY = dividerY - CONDITIONS_TEXT_GAP
    const availableLines = Math.max(0, Math.floor((startY - CONTENT_BOTTOM) / WRAP_LEADING) + 1)
    const conditionLines = fitText(
      `CONDICIONES: ${conditions}`,
      bold,
      10,
      CONTENT_WIDTH,
      availableLines,
    )
    if (conditionLines.length > 0) {
      drawLines(page, conditionLines, MARGIN, startY, WRAP_LEADING, bold, 10, MUTED)
    }
  }

  // Pie en todas las páginas: fecha de generación y numeración
  const pages = document.getPages()
  const total = pages.length
  for (const [index, sheet] of pages.entries()) {
    sheet.drawLine({
      start: { x: MARGIN, y: FOOTER_LINE_Y },
      end: { x: MARGIN + CONTENT_WIDTH, y: FOOTER_LINE_Y },
      thickness: 0.5,
      color: LINE,
    })
    sheet.drawText(`Generado con QvaTools · ${formatPdfDate(generatedAt)}`, {
      x: MARGIN,
      y: FOOTER_TEXT_Y,
      size: 8,
      font: regular,
      color: MUTED,
    })
    drawRight(
      sheet,
      `Página ${index + 1} de ${total}`,
      MARGIN + CONTENT_WIDTH,
      FOOTER_TEXT_Y,
      regular,
      8,
      MUTED,
    )
  }

  return document.save()
}
