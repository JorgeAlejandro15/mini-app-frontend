import { describe, expect, it } from 'vitest'
import { isPdf, viewerErrorMessage } from './viewer-state'

describe('viewerErrorMessage', () => {
  it('explica que el enlace no existe', () => {
    expect(viewerErrorMessage({ status: 404, code: 'DELIVERY_NOT_FOUND' })).toContain('no existe')
  })

  it('explica que el enlace caducó o ya se usó', () => {
    const message = viewerErrorMessage({ status: 410, code: 'DELIVERY_EXPIRED' })
    expect(message).toContain('caducó')
    expect(message).toContain('usó')
  })

  it('pide esperar cuando hay demasiadas solicitudes', () => {
    expect(viewerErrorMessage({ status: 429, code: 'RATE_LIMITED' })).toContain('demasiadas')
  })

  it('distingue un fallo de red', () => {
    expect(viewerErrorMessage({ status: 0 })).toContain('conectar')
  })

  it('prefiere el mensaje seguro del backend en errores 5xx', () => {
    expect(
      viewerErrorMessage({
        status: 503,
        code: 'STORAGE_CAPACITY_EXCEEDED',
        message: 'No hay espacio temporal.',
      }),
    ).toBe('No hay espacio temporal.')
  })

  it('tiene un mensaje genérico para el resto', () => {
    expect(viewerErrorMessage({ status: 500 })).toContain('No pudimos')
  })
})

describe('isPdf', () => {
  it('reconoce solo el tipo PDF', () => {
    expect(isPdf('application/pdf')).toBe(true)
    expect(isPdf('application/json')).toBe(false)
  })
})
