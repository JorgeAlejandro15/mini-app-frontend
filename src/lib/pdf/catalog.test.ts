import { PDFArray, PDFDocument, PDFRawStream, StandardFonts, decodePDFRawStream } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import type { Catalog, CatalogGroup, CatalogProduct } from '../../features/catalog/types'
import { generateQrPng } from '../qr/generate'
import { generateCatalogPdf } from './catalog'
import { fitText } from './text'

const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII='

const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: 'p1',
  name: 'Camisa',
  description: 'Camisa de algodón',
  price: '120',
  category: '',
  ...overrides,
})

const catalog = (overrides: Partial<Catalog> = {}): Catalog => ({
  businessName: 'Taller Sur',
  description: 'Ropa hecha a mano',
  currency: 'CUP',
  contactWhatsapp: '+535551234',
  products: [product()],
  ...overrides,
})

const groups = (products: CatalogProduct[]): CatalogGroup[] => [{ category: null, products }]

const input = (value: Catalog, qrPng?: Uint8Array) => ({
  catalog: value,
  groups: groups(value.products),
  publicUrl: 'http://localhost:5173/catalogo/AAAAAAAAAAAAAAAAAAAAAA',
  expiresAt: '2026-12-26T00:00:00.000Z',
  qrPng,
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

describe('generateCatalogPdf', () => {
  it('etiqueta la categoría y la moneda para que se entiendan', async () => {
    const bytes = await generateCatalogPdf({
      ...input(catalog()),
      groups: [{ category: 'Calzado', products: [product()] }],
    })
    const text = await pdfText(bytes)

    expect(text).toContain('Categoría: Calzado')
    expect(text).toContain('Moneda: CUP')
  })

  it('genera un PDF de una página con un producto', async () => {
    const bytes = await generateCatalogPdf(input(catalog()))
    expect(Array.from(bytes.slice(0, 5))).toEqual([37, 80, 68, 70, 45])
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBe(1)
  })

  it('continúa en otra página con 20 productos', async () => {
    const products = Array.from({ length: 20 }, (_, index) =>
      product({ id: `p${index + 1}`, name: `Producto ${index + 1}` }),
    )
    const pdf = await PDFDocument.load(await generateCatalogPdf(input(catalog({ products }))))
    expect(pdf.getPageCount()).toBeGreaterThan(1)
  })

  it('incrusta una foto PNG y un QR sin lanzar', async () => {
    const qrPng = await generateQrPng(input(catalog()).publicUrl)
    const bytes = await generateCatalogPdf(
      input(catalog({ products: [product({ image: `data:image/png;base64,${TINY_PNG}` })] }), qrPng),
    )
    expect(bytes.length).toBeGreaterThan(1000)
  })

  it('omite una imagen WebP sin lanzar', async () => {
    const bytes = await generateCatalogPdf(
      input(catalog({ products: [product({ image: 'data:image/webp;base64,AAAA' })] })),
    )
    expect(bytes.length).toBeGreaterThan(500)
  })

  it('no lanza con textos largos ni emoji', async () => {
    const value = catalog({
      businessName: 'T'.repeat(1000),
      description: 'D'.repeat(1000),
      products: [product({ name: '👕'.repeat(300), description: '📦'.repeat(300) })],
    })
    const bytes = await generateCatalogPdf(input(value))
    expect(bytes.length).toBeGreaterThan(500)
  })

  it('fitText elimina el emoji', async () => {
    const pdf = await PDFDocument.create()
    const font = await pdf.embedFont(StandardFonts.Helvetica)
    const lines = fitText('Camisa 👕 ñ', font, 10, 100, 1)
    expect(lines.join('')).not.toContain('👕')
    expect(lines.join('')).toContain('ñ')
  })

  it('no lanza con caracteres de control WinAnsi ni imágenes corruptas', async () => {
    const value = catalog({
      businessName: 'Taller \u007f Sur',
      description: 'Control \u0081 \u0085 \u009f',
      products: [
        product({
          name: 'Camisa \u007f 👕 中文',
          description: '\u0085 \u0081',
          image: 'data:image/png;base64,AAAA',
        }),
      ],
    })
    await expect(generateCatalogPdf(input(value))).resolves.toBeInstanceOf(Uint8Array)
  })
})
