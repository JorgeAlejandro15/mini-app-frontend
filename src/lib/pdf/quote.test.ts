import { PDFArray, PDFDocument, PDFRawStream, StandardFonts, decodePDFRawStream } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { calculateQuote } from '../../features/quote/lib/calculate'
import type { Quote } from '../../features/quote/types'
import { generateQuotePdf } from './quote'
import { fitText } from './text'

const GENERATED = new Date('2026-11-27T00:00:00.000Z')

const baseQuote = (overrides: Partial<Quote> = {}): Quote => ({
  seller: { businessName: 'Taller Sur', name: 'Ana', address: 'La Habana', phone: '555', email: '' },
  client: { name: '', company: '', address: '', phone: '', email: '' },
  currency: 'CUP',
  usdRate: '24',
  items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '10' }],
  globalDiscount: '0',
  discountMode: 'percent',
  transport: '20',
  conditions: '',
  ...overrides,
})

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

async function pdfTexts(bytes: Uint8Array): Promise<string[]> {
  const document = await PDFDocument.load(bytes)
  const pages: string[] = []
  for (let index = 0; index < document.getPageCount(); index += 1) {
    pages.push(await pdfText(bytes, index))
  }
  return pages
}

const manyItems = (count: number, long = false) =>
  Array.from({ length: count }, (_, index) => {
    const n = String(index + 1).padStart(2, '0')
    return {
      id: `i${n}`,
      description: long
        ? `Producto ${n} con una descripción amplia que ocupa dos líneas FIN${n}`
        : `Producto ${n}`,
      quantity: '1',
      unitPrice: '10',
      discountPercent: '0',
    }
  })

describe('generateQuotePdf', () => {
  it('genera un PDF de una página con cabecera PDF', async () => {
    const quote = baseQuote()
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })

    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    const document = await PDFDocument.load(bytes)
    expect(document.getPageCount()).toBe(1)
  })

  it('incluye el transporte mayor que cero en los totales', async () => {
    const quote = baseQuote()
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })

    expect(await pdfText(bytes)).toContain('Transporte')
    expect(await pdfText(bytes)).toContain('20,00')
  })

  it('ajusta texto largo al ancho y al número de líneas disponibles', async () => {
    const document = await PDFDocument.create()
    const font = await document.embedFont(StandardFonts.Helvetica)
    const lines = fitText('x'.repeat(200), font, 9, 237, 3)

    expect(lines.length).toBe(3)
    for (const line of lines) {
      expect(font.widthOfTextAtSize(line, 9)).toBeLessThanOrEqual(237)
    }
    expect(lines.at(-1)).toContain('…')
  })

  it('acepta texto largo sin fallar', async () => {
    const quote = baseQuote({
      client: { name: 'x'.repeat(200), company: '', address: '', phone: '', email: '' },
      conditions: 'Condición larga. '.repeat(40),
    })
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })

    expect(bytes.length).toBeGreaterThan(1000)
  })

  it('usa texto de reserva cuando el nombre y la descripción no son dibujables', async () => {
    const quote = baseQuote({
      seller: { ...baseQuote().seller, businessName: '漢字' },
      items: [
        { id: 'i1', description: '漢字', quantity: '1', unitPrice: '10', discountPercent: '0' },
      ],
    })
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })
    const text = await pdfText(bytes)

    expect(text).toContain('Cotizaci')
    expect((text.match(/Producto/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('imprime el total una sola vez', async () => {
    const quote = baseQuote()
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    expect((text.match(/200,00/g) ?? []).length).toBe(1)
  })

  it('identifica la moneda en la cabecera', async () => {
    const quote = baseQuote()
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    expect(text).toContain('COTIZACIÓN · CUP')
  })

  it('omite las filas de descuento y transporte en cero', async () => {
    const quote = baseQuote({ transport: '0' })
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    expect(text).not.toContain('Transporte')
    expect(text).not.toContain('Descuento')
  })

  it('imprime el teléfono del cliente antes del correo', async () => {
    const quote = baseQuote({
      client: { name: '', company: '', address: '', phone: '+53 5 876 4321', email: 'cliente@example.com' },
    })
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    const phoneIndex = text.indexOf('+53 5 876 4321')
    const emailIndex = text.indexOf('cliente@example.com')
    expect(phoneIndex).toBeGreaterThan(-1)
    expect(emailIndex).toBeGreaterThan(phoneIndex)
  })

  it('no solapa los datos completos del cliente con la cabecera de la tabla', async () => {
    const quote = baseQuote({
      client: {
        company: 'Cafetería El Patio',
        name: 'Luis García',
        address: 'Av. 5ta No. 12, Miramar',
        phone: '+53 5 876 4321',
        email: 'cliente@example.com',
      },
    })
    const raw = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    const emailIndex = raw.indexOf('cliente@example.com')
    expect(emailIndex).toBeGreaterThan(-1)
    const before = raw.slice(Math.max(0, emailIndex - 200), emailIndex)
    const emailY = Number(
      [...before.matchAll(/1 0 0 1 [\d.]+ ([\d.]+) Tm/g)].at(-1)?.[1],
    )
    expect(emailY).toBeGreaterThan(646.89)
  })

  it('imprime el cliente cuando solo tiene correo', async () => {
    const quote = baseQuote({
      client: { name: '', company: '', address: '', phone: '', email: 'cliente@example.com' },
    })
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    expect(text).toContain('cliente@example.com')
  })

  it('usa el fallback del negocio cuando está vacío', async () => {
    const quote = baseQuote({ seller: { ...baseQuote().seller, businessName: '' } })
    const text = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    expect(text).toContain('Tu negocio')
  })

  it('separa las condiciones del total con un divisor y espacio adicional', async () => {
    const quote = baseQuote({ conditions: 'Válida por 15 días.' })
    const raw = await pdfText(
      await generateQuotePdf({
        quote,
        calculation: calculateQuote(quote),
        generatedAt: GENERATED,
      }),
    )

    const fullWidthLines = [...raw.matchAll(/48 ([\d.]+) m\s*547\.28 \1 l/g)]
      .map((match) => Number(match[1]))
      .filter((y) => y !== 68)
    expect(fullWidthLines.length).toBeGreaterThanOrEqual(1)
    const dividerY = Math.max(...fullWidthLines)

    const condIndex = raw.indexOf('CONDICIONES:')
    expect(condIndex).toBeGreaterThan(-1)
    const beforeConditions = raw.slice(Math.max(0, condIndex - 200), condIndex)
    const conditionY = Number(
      [...beforeConditions.matchAll(/1 0 0 1 48 ([\d.]+) Tm/g)].at(-1)?.[1],
    )
    expect(conditionY).toBeLessThanOrEqual(dividerY - 16)
    expect(dividerY).toBeGreaterThan(68)
  })

  it('dibuja la fecha y Página 1 de 1 en el pie de una cotización de una página', async () => {
    const quote = baseQuote()
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })
    const text = await pdfText(bytes)

    expect(await PDFDocument.load(bytes).then((doc) => doc.getPageCount())).toBe(1)
    expect(text).toContain('Generado con QvaTools · 27/11/2026')
    expect(text).toContain('Página 1 de 1')
  })

  it('pagina 20 productos, conserva todos y repite cabecera y pie en cada página', async () => {
    const quote = baseQuote({ items: manyItems(20), transport: '0', conditions: '' })
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })
    const pages = await pdfTexts(bytes)

    expect(pages.length).toBeGreaterThan(1)
    const all = pages.join('\n')
    for (let n = 1; n <= 20; n += 1) {
      expect(all).toContain(`Producto ${String(n).padStart(2, '0')}`)
    }
    pages.forEach((text, index) => {
      expect(text).toContain('COTIZACIÓN · CUP')
      expect(text).toContain('Generado con QvaTools · 27/11/2026')
      expect(text).toContain(`Página ${index + 1} de ${pages.length}`)
    })
    const last = pages.at(-1)!
    expect(last).toContain('Subtotal')
    expect(last).toContain('TOTAL')
    expect(last).not.toContain('Cant.')
    expect(last).not.toContain('P. unitario')
  })

  it('mueve totales y condiciones a una página nueva cuando la tabla llena la página', async () => {
    const quote = baseQuote({
      items: manyItems(20),
      transport: '20',
      conditions: 'Válida por 15 días.',
    })
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })
    const pages = await pdfTexts(bytes)
    const last = pages.at(-1)!

    expect(pages.length).toBeGreaterThanOrEqual(2)
    expect(pages[0]).toContain('Producto 20')
    expect(pages[0]).not.toContain('CONDICIONES')
    expect(last).toContain('Subtotal')
    expect(last).toContain('Transporte')
    expect(last).toContain('TOTAL')
    expect(last).toContain('CONDICIONES: Válida por 15 días.')
    expect(last).toContain(`Página ${pages.length} de ${pages.length}`)
  })

  it('no parte una fila con descripción envuelta entre páginas', async () => {
    const quote = baseQuote({ items: manyItems(20, true), transport: '0', conditions: '' })
    const bytes = await generateQuotePdf({
      quote,
      calculation: calculateQuote(quote),
      generatedAt: GENERATED,
    })
    const pages = await pdfTexts(bytes)

    expect(pages.length).toBeGreaterThan(1)
    for (let n = 1; n <= 20; n += 1) {
      const id = String(n).padStart(2, '0')
      const page = pages.find((text) => text.includes(`Producto ${id}`))
      expect(page).toBeTruthy()
      expect(page).toContain(`FIN${id}`)
    }
    const tablePages = pages.filter((text) => /FIN\d\d/.test(text))
    expect(tablePages.length).toBeGreaterThan(1)
    for (const text of tablePages) {
      expect(text).toContain('Cant.')
      expect(text).toContain('P. unitario')
    }
  })
})
