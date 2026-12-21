import { PDFArray, PDFDocument, PDFRawStream, StandardFonts, decodePDFRawStream } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { calculateQuote } from '../../features/quote/lib/calculate'
import type { Quote } from '../../features/quote/types'
import { generateQuotePdf } from './quote'
import { fitText } from './text'

const baseQuote = (overrides: Partial<Quote> = {}): Quote => ({
  seller: { businessName: 'Taller Sur', name: 'Ana', address: 'La Habana', phone: '555', email: '' },
  client: { name: '', company: '', address: '', email: '' },
  currency: 'CUP',
  usdRate: '24',
  items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '10' }],
  globalDiscount: '0',
  discountMode: 'percent',
  transport: '20',
  conditions: '',
  ...overrides,
})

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

describe('generateQuotePdf', () => {
  it('genera un PDF de una página con cabecera PDF', async () => {
    const quote = baseQuote()
    const bytes = await generateQuotePdf({ quote, calculation: calculateQuote(quote) })

    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
    const document = await PDFDocument.load(bytes)
    expect(document.getPageCount()).toBe(1)
  })

  it('incluye el transporte mayor que cero en los totales', async () => {
    const quote = baseQuote()
    const bytes = await generateQuotePdf({ quote, calculation: calculateQuote(quote) })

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
      client: { name: 'x'.repeat(200), company: '', address: '', email: '' },
      conditions: 'Condición larga. '.repeat(40),
    })
    const bytes = await generateQuotePdf({ quote, calculation: calculateQuote(quote) })

    expect(bytes.length).toBeGreaterThan(1000)
  })

  it('usa texto de reserva cuando el nombre y la descripción no son dibujables', async () => {
    const quote = baseQuote({
      seller: { ...baseQuote().seller, businessName: '漢字' },
      items: [
        { id: 'i1', description: '漢字', quantity: '1', unitPrice: '10', discountPercent: '0' },
      ],
    })
    const bytes = await generateQuotePdf({ quote, calculation: calculateQuote(quote) })
    const text = await pdfText(bytes)

    expect(text).toContain('Cotizaci')
    expect((text.match(/Producto/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('imprime el total una sola vez', async () => {
    const quote = baseQuote()
    const text = await pdfText(await generateQuotePdf({ quote, calculation: calculateQuote(quote) }))

    expect((text.match(/200,00/g) ?? []).length).toBe(1)
  })

  it('identifica la moneda en la cabecera', async () => {
    const quote = baseQuote()
    const text = await pdfText(await generateQuotePdf({ quote, calculation: calculateQuote(quote) }))

    expect(text).toContain('COTIZACIÓN · CUP')
  })

  it('omite las filas de descuento y transporte en cero', async () => {
    const quote = baseQuote({ transport: '0' })
    const text = await pdfText(await generateQuotePdf({ quote, calculation: calculateQuote(quote) }))

    expect(text).not.toContain('Transporte')
    expect(text).not.toContain('Descuento')
  })

  it('imprime el cliente cuando solo tiene correo', async () => {
    const quote = baseQuote({
      client: { name: '', company: '', address: '', email: 'cliente@example.com' },
    })
    const text = await pdfText(await generateQuotePdf({ quote, calculation: calculateQuote(quote) }))

    expect(text).toContain('cliente@example.com')
  })

  it('usa el fallback del negocio cuando está vacío', async () => {
    const quote = baseQuote({ seller: { ...baseQuote().seller, businessName: '' } })
    const text = await pdfText(await generateQuotePdf({ quote, calculation: calculateQuote(quote) }))

    expect(text).toContain('Tu negocio')
  })
})
