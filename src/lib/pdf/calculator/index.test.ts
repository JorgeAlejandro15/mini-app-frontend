import { describe, expect, it } from 'vitest'
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { CurrencyCode } from '../../../lib/money/currency'
import { formatMoney } from '../../../lib/money/format'
import type {
  CalculatorMode,
  MaterialLine,
  ProductionItemCalculation,
  SessionCalculation,
} from '../../../features/calculator/types'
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

function productionSessionWithMaterials(): SessionCalculation<ProductionItemCalculation> {
  const input = (id: string, name: string, materials: MaterialLine[]) => ({
    ...createProductionItem(id),
    name,
    quantity: '1',
    hours: '1',
    hourlyRate: '10',
    materials,
  })
  return calculateSession(
    [
      input('p1', 'Bolso', [
        { id: 'm1', name: 'Tela', unitPrice: '7', quantity: '1' },
        { id: 'm2', name: 'Hilo', unitPrice: '0.5', quantity: '2' },
        { id: 'm3', name: 'Cremallera', unitPrice: '3', quantity: '1' },
      ]),
      input('p2', 'Mochila', [
        { id: 'm4', name: 'Broches', unitPrice: '0.75', quantity: '4' },
      ]),
      input('p3', 'Cartera', []),
    ],
    calculateProductionItem,
    validateProductionItem,
  )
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
async function pdfLayout(bytes: Uint8Array, pageIndex = 0): Promise<{ texts: PdfTextItem[]; rects: PdfRectItem[] }> {
  const document = await PDFDocument.load(bytes)
  const contents = document.getPage(pageIndex).node.Contents()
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

async function pdfText(bytes: Uint8Array, pageIndex = 0): Promise<string> {
  const document = await PDFDocument.load(bytes)
  const contents = document.getPage(pageIndex).node.Contents()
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

  it('muestra los materiales de cada producto con cantidad, precio y total de línea', async () => {
    const bytes = await generateCalculatorPdf({
      mode: 'production',
      generatedAt: GENERATED,
      session: productionSessionWithMaterials(),
    } as CalculatorReport)
    const text = await pdfText(bytes)

    expect(text).toContain('· Tela')
    expect(text).toContain('· Hilo')
    expect(text).toContain('· Cremallera')
    expect(text).toContain('· Broches')
    expect(text).toContain(formatMoney(new Decimal('0.5'), 'CUP'))
    expect(text).toContain(formatMoney(new Decimal('1'), 'CUP'))
    expect(text).toContain(formatMoney(new Decimal('3'), 'CUP'))
  })

  it('deja 21 pt entre el último material y el producto siguiente', async () => {
    const bytes = await generateCalculatorPdf({
      mode: 'production',
      generatedAt: GENERATED,
      session: productionSessionWithMaterials(),
    } as CalculatorReport)
    const { texts, rects } = await pdfLayout(bytes)

    const cremallera = texts.find((t) => t.text === '· Cremallera')!
    const mochila = texts.find((t) => t.text === 'Mochila')!
    const broches = texts.find((t) => t.text === '· Broches')!
    const cartera = texts.find((t) => t.text === 'Cartera')!

    expect(cremallera.y - mochila.y).toBe(21)
    expect(broches.y - cartera.y).toBe(21)
    const stripe = rects.find((r) => r.color === '0.956863,0.968627,0.988235')!
    expect(stripe.y + stripe.height).toBeLessThan(cremallera.y - 7)
  })

  it('no parte un grupo producto+materiales entre páginas', async () => {
    const inputs = Array.from({ length: 20 }, (_, i) => ({
      ...createProductionItem(`p${i}`),
      name: `Producto ${String(i + 1).padStart(2, '0')}`,
      quantity: '1',
      hours: '1',
      hourlyRate: '10',
      materials: Array.from({ length: 4 }, (_, j) => ({
        id: `m${i}-${j}`,
        name: `Material ${String(i + 1).padStart(2, '0')}-${j + 1}`,
        unitPrice: '1',
        quantity: '1',
      })),
    }))
    const session = calculateSession(inputs, calculateProductionItem, validateProductionItem)
    const bytes = await generateCalculatorPdf({
      mode: 'production',
      generatedAt: GENERATED,
      session,
    } as CalculatorReport)

    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(1)
    const page1 = await pdfText(bytes, 1)
    for (const product of session.items) {
      if (page1.includes(product.name)) {
        for (const material of product.materials) expect(page1).toContain(material.name)
      }
    }
  })

  it('muestra los materiales en la moneda de su ítem sin solapar la etiqueta de moneda', async () => {
    const inputs = [
      {
        ...createProductionItem('a'),
        name: 'Producto CUP',
        quantity: '1',
        hours: '1',
        hourlyRate: '10',
        materials: [{ id: 'm1', name: 'Tela', unitPrice: '7', quantity: '1' }],
      },
      {
        ...createProductionItem('b'),
        name: 'Producto USD',
        currency: 'USD' as const,
        usdRate: '1',
        quantity: '1',
        hours: '1',
        hourlyRate: '10',
        materials: [{ id: 'm2', name: 'Broches', unitPrice: '2', quantity: '1' }],
      },
    ]
    const session = calculateSession(inputs, calculateProductionItem, validateProductionItem)
    const bytes = await generateCalculatorPdf({
      mode: 'production',
      generatedAt: GENERATED,
      session,
    } as CalculatorReport)
    const { texts } = await pdfLayout(bytes)

    expect(await pdfText(bytes)).toContain('Monedas: CUP, USD')
    const currencyLabel = texts.find((t) => t.text === 'CUP')!
    const material = texts.find((t) => t.text === '· Tela')!
    expect(currencyLabel.y - material.y).toBeGreaterThanOrEqual(8)
  })

  it('no inserta subfilas en los informes de Comercio y Servicios', async () => {
    for (const mode of ['commerce', 'services'] as const) {
      const { texts } = await pdfLayout(await generateCalculatorPdf(report(mode, 2, 'Producto')))
      expect(texts.some((t) => t.text.startsWith('· '))).toBe(false)
    }
  })

  it('mantiene el resumen y la banda por encima del pie con materiales que llenan la página', async () => {
    const inputs = Array.from({ length: 6 }, (_, i) => ({
      ...createProductionItem(`p${i}`),
      name: `Producto ${String(i + 1).padStart(2, '0')}`,
      quantity: '1',
      hours: '1',
      hourlyRate: '10',
      materials: Array.from({ length: 4 }, (_, j) => ({
        id: `m${i}-${j}`, name: `Mat ${i}-${j}`, unitPrice: '1', quantity: '1',
      })),
    }))
    const session = calculateSession(inputs, calculateProductionItem, validateProductionItem)
    const bytes = await generateCalculatorPdf({
      mode: 'production', generatedAt: GENERATED, session,
    } as CalculatorReport)
    const pageCount = (await PDFDocument.load(bytes)).getPageCount()

    let foundBand = false
    for (let page = 0; page < pageCount; page += 1) {
      const { texts, rects } = await pdfLayout(bytes, page)
      if (!texts.some((t) => t.text === 'BENEFICIO TOTAL')) continue
      foundBand = true
      const band = rects.find((r) => r.color === '0.894118,0.968627,0.937255')!
      expect(band.y).toBeGreaterThan(62)
      expect(texts.find((t) => t.text === 'Ingresos')!.y).toBeGreaterThan(62)
    }
    expect(foundBand).toBe(true)
  })

  it('conserva la separación de 18 pt entre filas sin materiales en los tres modos', async () => {
    const cases: Array<CalculatorReport> = [
      report('commerce', 2, 'Producto'),
      report('services', 2, 'Producto'),
      {
        mode: 'production',
        generatedAt: GENERATED,
        session: calculateSession(
          [1, 2].map((n) => ({
            ...createProductionItem(`p${n}`), name: `Producto ${n}`,
            quantity: '1', hours: '1', hourlyRate: '10', materials: [],
          })),
          calculateProductionItem,
          validateProductionItem,
        ),
      } as CalculatorReport,
    ]

    for (const reportToCheck of cases) {
      const { texts } = await pdfLayout(await generateCalculatorPdf(reportToCheck))
      const first = texts.find((t) => t.text === 'Producto 1')!
      const second = texts.find((t) => t.text === 'Producto 2')!
      expect(first.y - second.y).toBe(18)
    }
  })

  it('mantiene juntos un producto con 20 materiales en una sola página', async () => {
    const inputs = [
      ...Array.from({ length: 2 }, (_, i) => ({
        ...createProductionItem(`pre${i}`),
        name: `Previo ${i + 1}`,
        quantity: '1',
        hours: '1',
        hourlyRate: '10',
        materials: Array.from({ length: 4 }, (_, j) => ({
          id: `pm${i}-${j}`, name: `PM ${i}-${j}`, unitPrice: '1', quantity: '1',
        })),
      })),
      {
        ...createProductionItem('big'),
        name: 'Grande',
        quantity: '1',
        hours: '1',
        hourlyRate: '10',
        materials: Array.from({ length: 20 }, (_, j) => ({
          id: `b${j}`, name: `BIG ${j + 1}`, unitPrice: '1', quantity: '1',
        })),
      },
    ]
    const session = calculateSession(inputs, calculateProductionItem, validateProductionItem)
    const bytes = await generateCalculatorPdf({
      mode: 'production', generatedAt: GENERATED, session,
    } as CalculatorReport)
    const document = await PDFDocument.load(bytes)
    expect(document.getPageCount()).toBeGreaterThan(1)
    const pagesText = await Promise.all(
      Array.from({ length: document.getPageCount() }, (_, page) => pdfText(bytes, page)),
    )

    for (const product of session.items) {
      const matching = pagesText.filter((text) => text.includes(product.name))
      expect(matching).toHaveLength(1)
      for (const material of product.materials) expect(matching[0]).toContain(material.name)
    }
  })

  it('cuadra el total de la subfila de material con el resumen cuando la cantidad es mayor que 1', async () => {
    const input = {
      ...createProductionItem('p1'),
      name: 'Bolso',
      quantity: '3',
      hours: '1',
      hourlyRate: '10',
      materials: [{ id: 'm1', name: 'Tela', unitPrice: '200', quantity: '2' }],
    }
    const session = calculateSession([input], calculateProductionItem, validateProductionItem)
    expect(session.summary.materialsCost.toString()).toBe('1200')

    const bytes = await generateCalculatorPdf({
      mode: 'production',
      generatedAt: GENERATED,
      session,
    } as CalculatorReport)
    const { texts } = await pdfLayout(bytes)
    const material = texts.find((item) => item.text === '· Tela')!

    expect(
      texts.some(
        (item) => item.y === material.y && item.text === formatMoney(new Decimal(1200), 'CUP'),
      ),
    ).toBe(true)
  })
})
