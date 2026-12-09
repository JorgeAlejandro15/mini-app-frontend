import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import type { Quote, QuoteCalculation } from '../../features/quote/types'
import { formatMoney } from '../money/format'
import { fitText, wrapText } from './text'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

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
}): Promise<Uint8Array> {
  const { quote, calculation } = input
  const document = await PDFDocument.create()
  const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)

  // Cabecera de marca
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 96,
    width: PAGE_WIDTH,
    height: 96,
    color: BRAND,
  })
  page.drawText(
    fitText(quote.seller.businessName || 'Cotización', bold, 20, CONTENT_WIDTH, 1)[0] ?? 'Cotización',
    {
      x: MARGIN,
      y: PAGE_HEIGHT - 48,
      size: 20,
      font: bold,
      color: WHITE,
    },
  )
  page.drawText('COTIZACIÓN', {
    x: MARGIN,
    y: PAGE_HEIGHT - 70,
    size: 10,
    font: regular,
    color: WHITE,
  })

  // Vendedor y cliente
  const blockY = PAGE_HEIGHT - 130
  const sellerLines = [
    quote.seller.name,
    quote.seller.address,
    quote.seller.phone,
    quote.seller.email,
  ]
    .filter(Boolean)
    .map((line) => fitText(line, regular, 9, 220, 1)[0])
    .filter(Boolean)
    .slice(0, 4)
  drawLines(page, sellerLines, MARGIN, blockY, 14, regular, 9, MUTED)

  const clientLines = [
    quote.client.company,
    quote.client.name,
    quote.client.address,
    quote.client.email,
  ]
    .filter(Boolean)
    .map((line) => fitText(line, regular, 9, 237, 1)[0])
    .filter(Boolean)
    .slice(0, 4)
  if (clientLines.length > 0) {
    page.drawText('PARA', { x: PAGE_WIDTH / 2 + 12, y: blockY, size: 8, font: bold, color: MUTED })
    drawLines(page, clientLines, PAGE_WIDTH / 2 + 12, blockY - 14, 14, regular, 9, INK)
  }

  // Tabla de líneas
  let y = PAGE_HEIGHT - 215
  page.drawRectangle({
    x: MARGIN,
    y: y - 6,
    width: CONTENT_WIDTH,
    height: 26,
    color: LINE,
  })
  page.drawText('Producto', { x: MARGIN + 8, y: y + 2, size: 9, font: bold, color: INK })
  drawRight(page, 'Cant.', MARGIN + 320, y + 2, bold, 9, INK)
  drawRight(page, 'P. unitario', MARGIN + 405, y + 2, bold, 9, INK)
  drawRight(page, 'Subtotal', PAGE_WIDTH - MARGIN - 8, y + 2, bold, 9, INK)
  y -= 32

  for (const [index, line] of calculation.lines.entries()) {
    if (index % 2 === 1) {
      page.drawRectangle({ x: MARGIN, y: y - 6, width: CONTENT_WIDTH, height: 24, color: ROW_TINT })
    }
    const description = line.description || 'Producto'
    const wrapped = wrapText(description, regular, 9, 240)
    page.drawText(wrapped[0] ?? 'Producto', { x: MARGIN + 8, y, size: 9, font: regular, color: INK })
    drawRight(page, String(line.quantity), MARGIN + 320, y, regular, 9, INK)
    drawRight(page, formatMoney(line.unitPrice, quote.currency), MARGIN + 405, y, regular, 9, INK)
    drawRight(page, formatMoney(line.lineSubtotal, quote.currency), PAGE_WIDTH - MARGIN - 8, y, regular, 9, INK)
    y -= 24
    if (wrapped.length > 1) {
      drawLines(page, wrapped.slice(1), MARGIN + 8, y, 12, regular, 8, MUTED)
      y -= 12 * (wrapped.length - 1)
    }
  }

  if (calculation.lines.length === 0) {
    page.drawText('Sin productos', { x: MARGIN + 8, y, size: 9, font: regular, color: MUTED })
    y -= 24
  }

  // Totales
  y -= 18
  const totalsX = PAGE_WIDTH - MARGIN - 200
  page.drawText('Subtotal', { x: totalsX, y, size: 9, font: regular, color: MUTED })
  drawRight(page, formatMoney(calculation.subtotal, quote.currency), PAGE_WIDTH - MARGIN - 8, y, regular, 9, INK)
  y -= 18
  page.drawText('Descuento', { x: totalsX, y, size: 9, font: regular, color: MUTED })
  drawRight(page, `-${formatMoney(calculation.discountAmount, quote.currency)}`, PAGE_WIDTH - MARGIN - 8, y, regular, 9, INK)
  y -= 18
  page.drawText('Transporte', { x: totalsX, y, size: 9, font: regular, color: MUTED })
  drawRight(page, formatMoney(calculation.transport, quote.currency), PAGE_WIDTH - MARGIN - 8, y, regular, 9, INK)
  y -= 30

  page.drawRectangle({
    x: totalsX - 12,
    y: y - 12,
    width: 212,
    height: 38,
    color: POSITIVE_SOFT,
  })
  page.drawText('TOTAL', { x: totalsX, y, size: 10, font: bold, color: POSITIVE })
  drawRight(page, formatMoney(calculation.total, quote.currency), PAGE_WIDTH - MARGIN - 16, y, bold, 14, POSITIVE)

  // Condiciones y pie
  const conditions = quote.conditions.trim()
  if (conditions) {
    const startY = Math.min(120, y - 24)
    const availableLines = Math.max(0, Math.floor((startY - 72) / 12))
    const conditionLines = fitText(
      `CONDICIONES: ${conditions}`,
      regular,
      9,
      CONTENT_WIDTH,
      availableLines,
    )
    if (conditionLines.length > 0) {
      drawLines(page, conditionLines, MARGIN, startY, 12, regular, 9, MUTED)
    }
  }

  page.drawLine({
    start: { x: MARGIN, y: 68 },
    end: { x: PAGE_WIDTH - MARGIN, y: 68 },
    thickness: 0.5,
    color: LINE,
  })
  page.drawText('Generado con QvaTools', { x: MARGIN, y: 50, size: 8, font: regular, color: MUTED })

  return document.save()
}
