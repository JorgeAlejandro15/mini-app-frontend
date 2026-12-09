import { PDFDocument, StandardFonts } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { buildColumns, leftEdge, rightEdge } from './grid'

const SPECS = [
  { key: 'name', fraction: 0.4 },
  { key: 'quantity', fraction: 0.075 },
  { key: 'unitCost', fraction: 0.175 },
  { key: 'salePrice', fraction: 0.175 },
  { key: 'total', fraction: 0.175 },
] as const

const WIDTH = 595.28 - 48 * 2
const PADDING = 6

describe('buildColumns', () => {
  it('reparte todo el ancho sin huecos ni solapes', () => {
    const columns = buildColumns(48, WIDTH, SPECS)

    expect(columns.name.left).toBe(48)
    expect(columns.total.right).toBeCloseTo(48 + WIDTH, 5)
    for (let i = 1; i < SPECS.length; i += 1) {
      const previous = columns[SPECS[i - 1].key]
      const current = columns[SPECS[i].key]
      expect(current.left).toBeCloseTo(previous.right, 5)
    }
  })

  it('deja espacio entre los importes alineados a la derecha', async () => {
    const document = await PDFDocument.create()
    const font = await document.embedFont(StandardFonts.Helvetica)
    const columns = buildColumns(48, WIDTH, SPECS)
    // Peor caso: símbolo de tres caracteres, siete dígitos y sin código ISO.
    const widest = 'RD\u00a01.234.567,89'
    const valueWidth = font.widthOfTextAtSize(widest, 8)

    expect(valueWidth).toBeLessThan(columns.unitCost.width - PADDING * 2)

    const costStart = rightEdge(columns.unitCost, PADDING) - valueWidth
    const priceStart = rightEdge(columns.salePrice, PADDING) - valueWidth
    const totalStart = rightEdge(columns.total, PADDING) - valueWidth

    expect(costStart).toBeGreaterThan(rightEdge(columns.quantity, PADDING))
    expect(priceStart - rightEdge(columns.unitCost, PADDING)).toBeGreaterThan(12)
    expect(totalStart - rightEdge(columns.salePrice, PADDING)).toBeGreaterThan(12)
    expect(leftEdge(columns.name, PADDING)).toBe(48 + PADDING)
  })
})
