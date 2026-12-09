import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib'
import { imageMime } from '../../features/catalog/lib/image'
import type { Catalog, CatalogGroup } from '../../features/catalog/types'
import { parseDecimal } from '../money/decimal'
import { formatMoney } from '../money/format'
import { fitText, pdfSafeText, wrapText } from './text'

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const BRAND_HEIGHT = 96
const IMAGE_SIZE = 64
const PRICE_WIDTH = 96
const QR_SIZE = 88

const INK = rgb(0x10 / 255, 0x1a / 255, 0x2c / 255)
const MUTED = rgb(0x5a / 255, 0x69 / 255, 0x84 / 255)
const BRAND = rgb(0x1f / 255, 0x47 / 255, 0xe0 / 255)
const POSITIVE = rgb(0x0b / 255, 0x8f / 255, 0x6b / 255)
const POSITIVE_SOFT = rgb(0xe4 / 255, 0xf7 / 255, 0xef / 255)
const LINE = rgb(0xdd / 255, 0xe4 / 255, 0xf0 / 255)
const ROW_TINT = rgb(0xf4 / 255, 0xf7 / 255, 0xfc / 255)
const WHITE = rgb(1, 1, 1)

const RIGHT = MARGIN + CONTENT_WIDTH

function decodeBase64(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const binary = atob(base64)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function drawLine(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color = INK,
): void {
  const safe = pdfSafeText(text)
  if (safe) page.drawText(safe, { x, y, size, font, color })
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
  const safe = pdfSafeText(text)
  if (!safe) return
  page.drawText(safe, {
    x: xRight - font.widthOfTextAtSize(safe, size),
    y,
    size,
    font,
    color,
  })
}

function drawSeparator(page: PDFPage, y: number): void {
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: RIGHT, y },
    thickness: 0.5,
    color: LINE,
  })
}

/** La foto conserva su proporción y se centra dentro del recuadro. */
function drawProductImage(page: PDFPage, image: PDFImage, bottomY: number): void {
  const scale = Math.min((IMAGE_SIZE - 8) / image.width, (IMAGE_SIZE - 8) / image.height)
  const width = image.width * scale
  const height = image.height * scale
  page.drawImage(image, {
    x: MARGIN + (IMAGE_SIZE - width) / 2,
    y: bottomY + (IMAGE_SIZE - height) / 2,
    width,
    height,
  })
}

export async function generateCatalogPdf(input: {
  catalog: Catalog
  groups: CatalogGroup[]
  publicUrl: string
  expiresAt: string
  qrPng?: Uint8Array
}): Promise<Uint8Array> {
  const { catalog, groups, publicUrl, expiresAt, qrPng } = input
  const document = await PDFDocument.create()
  const regular = await document.embedFont(StandardFonts.Helvetica)
  const bold = await document.embedFont(StandardFonts.HelveticaBold)

  function drawBrand(page: PDFPage): void {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - BRAND_HEIGHT,
      width: PAGE_WIDTH,
      height: BRAND_HEIGHT,
      color: BRAND,
    })
    drawLine(page, 'QvaTools', MARGIN, PAGE_HEIGHT - 42, bold, 20, WHITE)
    drawLine(page, 'CATÁLOGO', MARGIN, PAGE_HEIGHT - 66, regular, 11, WHITE)
  }

  let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  drawBrand(page)
  let y = PAGE_HEIGHT - BRAND_HEIGHT - 28

  function need(space: number): void {
    if (y - space >= MARGIN + 32) return
    page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawBrand(page)
    y = PAGE_HEIGHT - BRAND_HEIGHT - 28
  }

  const businessName = fitText(catalog.businessName, bold, 20, CONTENT_WIDTH, 1)[0] ?? ''
  drawLine(page, businessName, MARGIN, y, bold, 20, INK)
  y -= 28

  if (catalog.description.trim()) {
    for (const line of wrapText(catalog.description, regular, 10, CONTENT_WIDTH).slice(0, 3)) {
      if (y < MARGIN + 32) break
      drawLine(page, line, MARGIN, y, regular, 10, MUTED)
      y -= 14
    }
    y -= 6
  }

  const expiryText = new Date(expiresAt).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const metaLines = [
    ...(catalog.contactWhatsapp.trim() ? [`WhatsApp: ${catalog.contactWhatsapp}`] : []),
    `Moneda: ${catalog.currency}`,
    `Válido hasta ${expiryText}`,
  ]
  const metaHeight = metaLines.length * 14 + 12
  need(metaHeight + 24)
  const metaTop = y + 8
  page.drawRectangle({
    x: MARGIN,
    y: metaTop - metaHeight,
    width: CONTENT_WIDTH,
    height: metaHeight,
    color: ROW_TINT,
  })
  let metaY = metaTop - 10
  for (const line of metaLines) {
    drawLine(page, line, MARGIN + 10, metaY, regular, 9, MUTED)
    metaY -= 14
  }
  y = metaTop - metaHeight - 18

  for (const group of groups) {
    need(48)
    drawLine(page, `Categoría: ${group.category ?? 'Otros productos'}`, MARGIN, y, bold, 12, BRAND)
    y -= 12
    drawSeparator(page, y)
    y -= 16

    for (const item of group.products) {
      const mime = imageMime(item.image)
      const hasImage = Boolean(item.image) && (mime === 'image/jpeg' || mime === 'image/png')
      const textX = MARGIN + (hasImage ? IMAGE_SIZE + 12 : 0)
      const textWidth = RIGHT - PRICE_WIDTH - 12 - textX
      const descriptionLines = wrapText(item.description, regular, 9, textWidth).slice(0, 3)
      const blockHeight = Math.max(
        hasImage ? IMAGE_SIZE + 16 : 34,
        18 + descriptionLines.length * 12 + 14,
      )
      need(blockHeight + 8)

      if (hasImage) {
        try {
          const bytes = decodeBase64(item.image!)
          const image = mime === 'image/png' ? await document.embedPng(bytes) : await document.embedJpg(bytes)
          page.drawRectangle({
            x: MARGIN,
            y: y - IMAGE_SIZE,
            width: IMAGE_SIZE,
            height: IMAGE_SIZE,
            color: WHITE,
            borderColor: LINE,
            borderWidth: 0.75,
          })
          drawProductImage(page, image, y - IMAGE_SIZE)
        } catch {
          // Una imagen corrupta no rompe el catálogo.
        }
      }

      const name = fitText(item.name, bold, 10, textWidth, 1)[0] ?? ''
      drawLine(page, name, textX, y, bold, 10, INK)

      const price = formatMoney(parseDecimal(item.price), catalog.currency)
      const priceWidth = bold.widthOfTextAtSize(pdfSafeText(price), 11)
      page.drawRectangle({
        x: RIGHT - priceWidth - 16,
        y: y - 4,
        width: priceWidth + 16,
        height: 18,
        color: POSITIVE_SOFT,
      })
      drawRight(page, price, RIGHT - 8, y + 1, bold, 11, POSITIVE)

      let descY = y - 16
      for (const line of descriptionLines) {
        drawLine(page, line, textX, descY, regular, 9, MUTED)
        descY -= 12
      }

      const bottom = Math.min(hasImage ? y - IMAGE_SIZE : y, descY + 4)
      drawSeparator(page, bottom - 4)
      y = bottom - 16
    }
    y -= 8
  }

  const qrSize = qrPng ? QR_SIZE : 0
  const urlWidth = CONTENT_WIDTH - (qrPng ? QR_SIZE + 14 : 0)
  const urlLines = wrapText(publicUrl, regular, 9, urlWidth).slice(0, 3)
  need(24 + Math.max(qrSize, 16 + urlLines.length * 12 + 14) + 16)
  drawLine(page, 'CATÁLOGO EN LÍNEA', MARGIN, y, bold, 11, BRAND)
  y -= 12

  const blockTop = y
  const textX = MARGIN + (qrPng ? QR_SIZE + 14 : 0)
  if (qrPng) {
    try {
      const image = await document.embedPng(qrPng)
      page.drawRectangle({
        x: MARGIN,
        y: blockTop - QR_SIZE,
        width: QR_SIZE,
        height: QR_SIZE,
        color: WHITE,
        borderColor: LINE,
        borderWidth: 1,
      })
      page.drawImage(image, {
        x: MARGIN + 4,
        y: blockTop - QR_SIZE + 4,
        width: QR_SIZE - 8,
        height: QR_SIZE - 8,
      })
    } catch {
      drawLine(page, 'No se pudo incluir el QR.', MARGIN, blockTop - 6, regular, 9, MUTED)
    }
  }

  drawLine(page, 'Escanea o abre el enlace para ver el catálogo', textX, blockTop - 6, regular, 9, MUTED)
  let linkY = blockTop - 24
  for (const line of urlLines) {
    drawLine(page, line, textX, linkY, regular, 9, INK)
    linkY -= 12
  }
  drawLine(page, `Caduca el ${expiryText}`, textX, linkY - 2, regular, 9, MUTED)

  y = Math.min(blockTop - qrSize, linkY - 14) - 8

  const pages = document.getPages()
  const total = pages.length
  for (const [index, sheet] of pages.entries()) {
    drawLine(sheet, 'Generado con QvaTools', MARGIN, 28, regular, 8, MUTED)
    drawRight(sheet, `Página ${index + 1} de ${total}`, RIGHT, 28, regular, 8, MUTED)
  }

  return document.save()
}
