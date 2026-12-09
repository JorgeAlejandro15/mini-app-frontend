import { describe, expect, it } from 'vitest'
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { CurrencyCode } from '../../../lib/money/currency'
import type { CalculatorMode, SessionCalculation } from '../../../features/calculator/types'
import { createProductionItem } from '../../../features/calculator/constants'
import { calculateProductionItem, validateProductionItem } from '../../../features/calculator/modes/production/calculate'
import { calculateSession } from '../../../features/calculator/lib/session'
import type { CalculatorReport } from './types'
import {
  formatReportDate,
  generateCalculatorPdf,
  reportTitle,
  sanitizeReportText,
} from './index'

const GENERATED = new Date('2026-11-27T00:00:00.000Z')

function item(index: number, name: string, currency: CurrencyCode = 'CUP') {
  return {
    id: `i${index}`,
    mode: 'commerce' as const,
    name,
    currency,
    quantity: 1,
    directCost: new Decimal(10),
    laborCost: ZERO,
    operatingCost: ZERO,
    expensesAmount: ZERO,
    totalUnitCost: new Decimal(10),
    totalCost: new Decimal(10),
    totalHours: ZERO,
    breakEvenPrice: new Decimal(10),
    suggestedSalePrice: new Decimal(15),
    salePrice: new Decimal(15),
    unitProfit: new Decimal(5),
    totalRevenue: new Decimal(15),
    totalProfit: new Decimal(5),
    marginPercent: new Decimal('33.3333333333333333333333333'),
    markupPercent: new Decimal(50),
    effectiveHourlyRate: ZERO,
    salePriceUsd: new Decimal('0.15'),
    totalProfitUsd: new Decimal('0.05'),
    totalCostUsd: new Decimal('0.10'),
    belowCost: false,
  }
}

function report(mode: CalculatorMode, count: number, name: string): CalculatorReport {
  const items = Array.from({ length: count }, (_, index) => item(index, `${name} ${index + 1}`))
  const session: SessionCalculation<typeof items[number]> = {
    items,
    invalidIds: [],
    errors: {},
    summary: {
      directCost: new Decimal(10 * count),
      materialsCost: ZERO,
      additionalCosts: ZERO,
      laborCost: ZERO,
      operatingCost: ZERO,
      expensesAmount: ZERO,
      totalCost: new Decimal(10 * count),
      totalHours: ZERO,
      weightedEffectiveHourlyRate: ZERO,
      totalRevenue: new Decimal(15 * count),
      totalProfit: new Decimal(5 * count),
      totalRevenueUsd: new Decimal('0.15').times(count),
      totalProfitUsd: new Decimal('0.05').times(count),
      totalCostUsd: new Decimal('0.10').times(count),
    },
    singleCurrency: 'CUP',
    isValid: true,
    invalidCount: 0,
    isDownloadable: true,
  }
  return { mode, generatedAt: GENERATED, session } as CalculatorReport
}

interface PdfTextItem {
  text: string
  y: number
}

interface PdfRectItem {
  y: number
  height: number
  color: string
}

/** Extrae textos y rectángulos rellenos con sus coordenadas PDF. */
async function pdfLayout(bytes: Uint8Array): Promise<{ texts: PdfTextItem[]; rects: PdfRectItem[] }> {
  const document = await PDFDocument.load(bytes)
  const contents = document.getPage(0).node.Contents()
  const stream =
    contents instanceof PDFArray ? contents.lookup(0) : contents && document.context.lookup(contents)
  if (!(stream instanceof PDFRawStream)) return { texts: [], rects: [] }
  const raw = new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode())
  const tokens = raw.match(/\/[\w-]+|<[0-9A-Fa-f]+>|-?\d+(?:\.\d+)?|[A-Za-z*]+|\[[^\]]*\]/g) ?? []

  const texts: PdfTextItem[] = []
  const rects: PdfRectItem[] = []
  const stack: Array<{ fill: string; tx: number; ty: number }> = []
  let state = { fill: '0,0,0', tx: 0, ty: 0, y: 0 }
  let path: Array<[number, number]> = []
  let operands: Array<number | { name?: string; text?: string }> = []

  for (const token of tokens) {
    if (token.startsWith('/')) {
      operands.push({ name: token.slice(1) })
    } else if (token.startsWith('<')) {
      const hex = token.slice(1, -1)
      const decoded = Uint8Array.from(hex.match(/.{2}/g) ?? [], (pair) => parseInt(pair, 16))
      operands.push({ text: new TextDecoder('latin1').decode(decoded) })
    } else if (/^-?\d/.test(token)) {
      operands.push(Number(token))
    } else {
      const numbers = operands.filter((value): value is number => typeof value === 'number')
      switch (token) {
        case 'q':
          stack.push({ fill: state.fill, tx: state.tx, ty: state.ty })
          break
        case 'Q': {
          const previous = stack.pop()
          if (previous) state = { ...state, ...previous }
          break
        }
        case 'cm':
          if (numbers.length >= 6) {
            state.tx += numbers[4]
            state.ty += numbers[5]
          }
          break
        case 'rg':
          if (numbers.length >= 3) state.fill = numbers.slice(0, 3).map((n) => n.toFixed(6)).join(',')
          break
        case 'm':
        case 'l':
          if (numbers.length >= 2) path.push([numbers[0] + state.tx, numbers[1] + state.ty])
          break
        case 'f':
          if (path.length > 0) {
            const ys = path.map((point) => point[1])
            rects.push({
              y: Math.min(...ys),
              height: Math.max(...ys) - Math.min(...ys),
              color: state.fill,
            })
          }
          path = []
          break
        case 'S':
        case 's':
        case 'B':
        case 'b':
          path = []
          break
        case 'Tm':
          if (numbers.length >= 6) state.y = numbers[5] + state.ty
          break
        case 'Tj': {
          const text = operands.find((value) => value && typeof value === 'object' && value.text)
          if (text && typeof text === 'object' && text.text) {
            texts.push({ text: text.text, y: state.y })
          }
          break
        }
        default:
          break
      }
      operands = []
    }
  }
  return { texts, rects }
}

async function pdfText(bytes: Uint8Array): Promise<string> {
  const document = await PDFDocument.load(bytes)
  const contents = document.getPage(0).node.Contents()
  const stream =
    contents instanceof PDFArray ? contents.lookup(0) : contents && document.context.lookup(contents)
  if (!(stream instanceof PDFRawStream)) return ''
  const raw = new TextDecoder('latin1').decode(decodePDFRawStream(stream).decode())
  return raw.replace(/<([0-9A-Fa-f]+)>/g, (_, hex: string) => {
    const bytes = Uint8Array.from(hex.match(/.{2}/g) ?? [], (pair) => parseInt(pair, 16))
    return new TextDecoder('latin1').decode(bytes)
  })
}

describe('generateCalculatorPdf', () => {
  it('muestra la moneda de los cálculos en la cabecera', async () => {
    const bytes = await generateCalculatorPdf(report('commerce', 2, 'Producto'))
    expect(await pdfText(bytes)).toContain('Moneda de los cálculos: CUP')
  })

  it('señala cada moneda cuando el informe es mixto', async () => {
    const base = report('commerce', 2, 'Producto')
    const mixed = {
      ...base,
      session: {
        ...base.session,
        singleCurrency: null,
        items: [item(1, 'Pan', 'CUP'), item(2, 'Café', 'USD')],
      },
    } as CalculatorReport
    const text = await pdfText(await generateCalculatorPdf(mixed))

    expect(text).toContain('Monedas: CUP, USD')
    expect(text).toContain('totales en USD')
  })

  it('identifica en USD la fila de coste total de un informe mixto', async () => {
    const base = report('commerce', 2, 'Producto')
    const mixed = {
      ...base,
      session: {
        ...base.session,
        singleCurrency: null,
        items: [item(1, 'Pan', 'CUP'), item(2, 'Café', 'USD')],
      },
    } as CalculatorReport
    const text = await pdfText(await generateCalculatorPdf(mixed))

    expect(text).toContain('Coste total (USD)')
  })

  it('deja la banda de beneficio por debajo de coste total e ingresos', async () => {
    const { texts, rects } = await pdfLayout(await generateCalculatorPdf(report('commerce', 1, 'Camiseta personal')))
    const coste = texts.find((item) => item.text === 'Coste total')
    const ingresos = texts.find((item) => item.text === 'Ingresos')
    const banda = rects.find((item) => item.color === '0.894118,0.968627,0.937255')

    expect(coste).toBeDefined()
    expect(ingresos).toBeDefined()
    expect(banda).toBeDefined()
    expect(ingresos!.y).toBeLessThan(coste!.y - 10)
    // El borde superior de la banda debe quedar por debajo de «Ingresos».
    expect(banda!.y + banda!.height).toBeLessThan(ingresos!.y - 10)
  })

  it('pinta la banda de beneficio en rojo cuando el beneficio es negativo', async () => {
    const base = report('commerce', 1, 'Producto')
    const first = base.session.items[0]!
    const negative = {
      ...base,
      session: {
        ...base.session,
        items: [{
          ...first,
          totalUnitCost: new Decimal(20),
          breakEvenPrice: new Decimal(20),
          totalCost: new Decimal(20),
          totalCostUsd: new Decimal('0.20'),
          totalProfit: new Decimal(-5),
          totalProfitUsd: new Decimal('-0.05'),
        }],
        summary: {
          ...base.session.summary,
          totalCost: new Decimal(20),
          totalCostUsd: new Decimal('0.20'),
          totalProfit: new Decimal(-5),
          totalProfitUsd: new Decimal('-0.05'),
        },
      },
    } as CalculatorReport

    const { rects } = await pdfLayout(await generateCalculatorPdf(negative))

    expect(rects.some(rect => rect.color === '0.992157,0.917647,0.925490')).toBe(true)
    expect(rects.some(rect => rect.color === '0.894118,0.968627,0.937255')).toBe(false)
  })

  it('usa el beneficio en USD para la banda de una sesión mixta', async () => {
    const base = report('commerce', 2, 'Producto')
    const mixed = {
      ...base,
      session: {
        ...base.session,
        singleCurrency: null,
        items: [item(1, 'Pan', 'CUP'), item(2, 'Café', 'USD')],
        summary: {
          ...base.session.summary,
          totalProfit: new Decimal(5),
          totalProfitUsd: new Decimal('-0.05'),
        },
      },
    } as CalculatorReport

    const { rects } = await pdfLayout(await generateCalculatorPdf(mixed))

    expect(rects.some(rect => rect.color === '0.992157,0.917647,0.925490')).toBe(true)
    expect(rects.some(rect => rect.color === '0.894118,0.968627,0.937255')).toBe(false)
  })

  it('genera un PDF de una página para 20 nombres cortos', async () => {
    const bytes = await generateCalculatorPdf(report('commerce', 20, 'Producto'))
    expect(bytes.slice(0, 5)).toEqual(new TextEncoder().encode('%PDF-'))
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  })

  it('muestra el desglose total del PDF cuando la cantidad es mayor que 1', async () => {
    const input = {
      ...createProductionItem('p1'),
      name: 'Bolso',
      quantity: '3',
      hours: '1',
      hourlyRate: '10',
      materials: [{ id: 'm1', name: 'Tela', unitPrice: '7', quantity: '1' }],
    }
    const session = calculateSession([input], calculateProductionItem, validateProductionItem)
    expect(session.summary.materialsCost.toString()).toBe('21')
    expect(session.summary.laborCost.toString()).toBe('30')

    const production = {
      mode: 'production' as const,
      generatedAt: GENERATED,
      session,
    } as CalculatorReport
    const text = await pdfText(await generateCalculatorPdf(production))

    expect(text).toContain('Materiales')
    expect(text).toContain('21,00')
  })

  it('usa cabecera de la modalidad activa y fecha inyectable', () => {
    expect(reportTitle('production')).toBe('INFORME DE PRECIOS · PRODUCCIÓN')
    expect(reportTitle('services')).toBe('INFORME DE PRECIOS · SERVICIOS')
    expect(formatReportDate(GENERATED)).toBe('27/11/2026')
  })

  it('no supera dos páginas con nombres largos y sanea emoji', async () => {
    const bytes = await generateCalculatorPdf(report('services', 20, 'Servicio muy largo con emoji 🎒'))
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeLessThanOrEqual(2)
    expect(sanitizeReportText('Bolso 🎒')).not.toContain('🎒')
  })
})
