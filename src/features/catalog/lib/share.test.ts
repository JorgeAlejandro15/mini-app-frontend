import { describe, expect, it } from 'vitest'
import { buildCatalogShareLink, catalogWhatsAppLink } from './share'

const publicUrl = 'http://localhost:5173/catalogo/AAAAAAAAAAAAAAAAAAAAAA'

describe('buildCatalogShareLink', () => {
  it('codifica el negocio y la URL pública en WhatsApp', () => {
    const link = buildCatalogShareLink(publicUrl, 'Taller Sur')
    expect(link.startsWith('https://wa.me/?text=')).toBe(true)
    expect(link).toContain(encodeURIComponent('Taller Sur'))
    expect(link).toContain(encodeURIComponent(publicUrl))
  })
})

describe('catalogWhatsAppLink', () => {
  it('normaliza el número e incluye el negocio', () => {
    const link = catalogWhatsAppLink('+53 555 1234', 'Taller Sur')
    expect(link.startsWith('https://wa.me/535551234?text=')).toBe(true)
    expect(link).toContain(encodeURIComponent('Taller Sur'))
  })

  it('pre-rellena el producto cuando se consulta una pieza concreta', () => {
    const link = catalogWhatsAppLink('+53 555 1234', 'Taller Sur', 'Camisa artesanal')
    expect(link).toContain(
      encodeURIComponent('Hola Taller Sur, me interesa Camisa artesanal'),
    )
  })

  it('devuelve una cadena vacía si el número no es válido', () => {
    expect(catalogWhatsAppLink('', 'Taller Sur')).toBe('')
    expect(catalogWhatsAppLink('123', 'Taller Sur')).toBe('')
  })
})
