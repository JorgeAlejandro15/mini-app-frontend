import { describe, expect, it } from 'vitest'
import type { Catalog, CatalogProduct, CatalogProductErrors, CatalogValidationErrors } from '../types'
import {
  catalogSizeBytes,
  createCatalogProduct,
  createEmptyCatalog,
  deriveCategories,
  formatCatalogSize,
  groupCatalogProducts,
  hasCatalogErrors,
  normalizeWhatsapp,
  toCatalogPayload,
  validateCatalog,
} from './catalog'

const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: 'p1',
  name: 'Camisa',
  description: '',
  price: '120',
  category: '',
  ...overrides,
})

const catalog = (overrides: Partial<Catalog> = {}): Catalog => ({
  businessName: 'Taller Sur',
  description: '',
  currency: 'CUP',
  contactWhatsapp: '',
  products: [product()],
  ...overrides,
})

function errorAt(errors: CatalogValidationErrors, path: string): string | undefined {
  const [section, field] = path.split('.')
  if (section === 'items') {
    return errors.items.p1?.[field as keyof CatalogProductErrors]
  }
  return errors[section as 'businessName' | 'description' | 'contactWhatsapp' | 'products']
}

describe('creación del borrador', () => {
  it('crea un borrador con un producto y moneda CUP', () => {
    const draft = createEmptyCatalog('p1')
    expect(draft.currency).toBe('CUP')
    expect(draft.products).toHaveLength(1)
    expect(draft.products[0].id).toBe('p1')
  })

  it('crea un producto vacío con el id indicado', () => {
    expect(createCatalogProduct('p1')).toEqual({
      id: 'p1',
      name: '',
      description: '',
      price: '',
      category: '',
    })
  })
})

describe('toCatalogPayload', () => {
  it('construye el DTO explícito, normaliza y deriva categorías', () => {
    const payload = toCatalogPayload(
      catalog({
        businessName: '  Taller Sur  ',
        contactWhatsapp: '+53 555 1234',
        products: [
          product({ name: ' Camisa ', price: '120,5', category: ' Ropa ' }),
        ],
      }),
    )
    expect(payload).toEqual({
      businessName: 'Taller Sur',
      currency: 'CUP',
      contactWhatsapp: '+535551234',
      categories: ['Ropa'],
      products: [{ id: 'p1', name: 'Camisa', price: '120.50', category: 'Ropa' }],
    })
  })

  it('omite los campos opcionales vacíos', () => {
    expect(toCatalogPayload(catalog())).toEqual({
      businessName: 'Taller Sur',
      currency: 'CUP',
      products: [{ id: 'p1', name: 'Camisa', price: '120.00' }],
    })
  })

  it('conserva un precio con tres decimales para que la validación lo rechace', () => {
    const payload = toCatalogPayload(catalog({ products: [product({ price: '1,999' })] }))
    expect(payload.products[0].price).toBe('1,999')
  })
})

describe('deriveCategories', () => {
  it('recorta, descarta vacías y deduplica en orden de aparición', () => {
    const products = [
      product({ id: '1', category: ' Ropa ' }),
      product({ id: '2', category: '' }),
      product({ id: '3', category: 'Comida' }),
      product({ id: '4', category: 'Ropa' }),
    ]
    expect(deriveCategories(products)).toEqual(['Ropa', 'Comida'])
  })
})

describe('groupCatalogProducts', () => {
  it('agrupa por categoría y deja sin categoría al final', () => {
    const groups = groupCatalogProducts([
      product({ id: '1', category: 'Ropa' }),
      product({ id: '2', category: '' }),
      product({ id: '3', category: 'Comida' }),
      product({ id: '4', category: 'Ropa' }),
    ])
    expect(groups.map((group) => group.category)).toEqual(['Ropa', 'Comida', null])
    expect(groups[0].products.map((item) => item.id)).toEqual(['1', '4'])
  })
})

describe('normalizeWhatsapp', () => {
  it('normaliza espacios y conserva el prefijo', () => {
    expect(normalizeWhatsapp('+53 555 1234')).toBe('+535551234')
    expect(normalizeWhatsapp('5551234')).toBe('5551234')
    expect(normalizeWhatsapp('+')).toBe('')
  })
})

describe('formatCatalogSize', () => {
  it('muestra un decimal con coma y el mínimo por debajo de 0,1 MB', () => {
    expect(formatCatalogSize(1.2 * 1024 * 1024)).toBe('1,2 MB')
    expect(formatCatalogSize(10 * 1024)).toBe('<0,1 MB')
  })
})

describe('validateCatalog', () => {
  it('acepta un catálogo válido', () => {
    const errors = validateCatalog(catalog())
    expect(hasCatalogErrors(errors)).toBe(false)
  })

  const cases: { name: string; change: (value: Catalog) => void; path?: string }[] = [
    { name: 'businessName vacío', change: (c) => { c.businessName = '' }, path: 'businessName' },
    { name: 'businessName de 121', change: (c) => { c.businessName = 'a'.repeat(121) }, path: 'businessName' },
    { name: 'descripción de 1.001', change: (c) => { c.description = 'a'.repeat(1001) }, path: 'description' },
    { name: 'WhatsApp inválido', change: (c) => { c.contactWhatsapp = '123' }, path: 'contactWhatsapp' },
    { name: '0 productos', change: (c) => { c.products = [] }, path: 'products' },
    {
      name: '21 productos',
      change: (c) => { c.products = Array.from({ length: 21 }, (_, i) => product({ id: `p${i + 1}` })) },
      path: 'products',
    },
    { name: 'nombre vacío', change: (c) => { c.products[0].name = '' }, path: 'items.name' },
    { name: 'nombre de 121', change: (c) => { c.products[0].name = 'a'.repeat(121) }, path: 'items.name' },
    { name: 'descripción de producto de 1.001', change: (c) => { c.products[0].description = 'a'.repeat(1001) }, path: 'items.description' },
    { name: 'categoría de 61', change: (c) => { c.products[0].category = 'a'.repeat(61) }, path: 'items.category' },
    { name: 'id de 65 caracteres', change: (c) => { c.products[0].id = 'a'.repeat(65) } },
    { name: 'precio 0', change: (c) => { c.products[0].price = '0' }, path: 'items.price' },
    { name: 'precio -1', change: (c) => { c.products[0].price = '-1' }, path: 'items.price' },
    { name: 'precio 1,999', change: (c) => { c.products[0].price = '1,999' }, path: 'items.price' },
    { name: 'precio abc', change: (c) => { c.products[0].price = 'abc' }, path: 'items.price' },
    { name: 'imagen remota', change: (c) => { c.products[0].image = 'https://example.com/foto.png' }, path: 'items.image' },
    { name: 'imagen SVG', change: (c) => { c.products[0].image = 'data:image/svg+xml;base64,AAAA' }, path: 'items.image' },
    { name: 'imagen GIF', change: (c) => { c.products[0].image = 'data:image/gif;base64,AAAA' }, path: 'items.image' },
    { name: 'imagen malformada', change: (c) => { c.products[0].image = 'data:image/png;base64,***' }, path: 'items.image' },
    {
      name: 'imagen de más de 1,5 MB',
      change: (c) => { c.products[0].image = `data:image/png;base64,${'A'.repeat(2_048_002)}=` },
      path: 'items.image',
    },
  ]

  for (const { name, change, path } of cases) {
    it(`rechaza ${name}`, () => {
      const value = catalog()
      change(value)
      const errors = validateCatalog(value)
      expect(hasCatalogErrors(errors)).toBe(true)
      if (path !== undefined) {
        expect(errorAt(errors, path)).toBeDefined()
      }
    })
  }

  it('rechaza un catálogo de más de 5 MiB', () => {
    const bigImage = `data:image/jpeg;base64,${'A'.repeat(1_866_668)}`
    const value = catalog({
      products: Array.from({ length: 4 }, (_, i) => product({ id: `p${i + 1}`, image: bigImage })),
    })
    expect(catalogSizeBytes(value)).toBeGreaterThan(5 * 1024 * 1024)
    expect(validateCatalog(value).products).toBeDefined()
  })

  it('no deja que un id __proto__ oculte el error del ítem', () => {
    const value = catalog({ products: [product({ id: '__proto__', name: '' })] })
    const errors = validateCatalog(value)

    expect(hasCatalogErrors(errors)).toBe(true)
    expect(Object.hasOwn(errors.items, '__proto__')).toBe(true)
    expect(errors.items['__proto__']?.name).toBeDefined()
  })

  it('no lee errores heredados para ids como constructor', () => {
    const value = catalog({ products: [product({ id: 'constructor' })] })
    const errors = validateCatalog(value)

    expect(errors.items['constructor']).toBeUndefined()
    expect(hasCatalogErrors(errors)).toBe(false)
  })
})

describe('hasCatalogErrors', () => {
  it('no cuenta los items vacíos como error', () => {
    expect(hasCatalogErrors(validateCatalog(catalog()))).toBe(false)
    expect(hasCatalogErrors({ items: {} })).toBe(false)
    expect(hasCatalogErrors({ items: { p1: { name: 'Falta' } } })).toBe(true)
  })
})
