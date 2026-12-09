import { describe, expect, it } from 'vitest'
import type { EntitlementStatus } from '../../../lib/permissions/types'
import { countQuoteErrors, omittedLinesLabel, quoteAction } from './action'
import type { QuoteValidationErrors } from '../types'

const input = (overrides: Partial<Parameters<typeof quoteAction>[0]> = {}) => ({
  status: 'locked' as EntitlementStatus,
  errorCount: 0,
  catalogStatus: 'ready' as const,
  hasProducts: true,
  remaining: 3,
  ...overrides,
})

describe('quoteAction', () => {
  it('explica por qué el botón está deshabilitado mientras se comprueba el pago', () => {
    expect(quoteAction(input({ status: 'checking' }))).toEqual({
      kind: 'checking',
      label: 'Comprobando acceso…',
      disabled: true,
      reason: 'Estamos verificando tu pago con el servidor.',
    })
  })

  it('invita a revisar los datos en lugar de deshabilitarse sin motivo', () => {
    expect(quoteAction(input({ errorCount: 2 }))).toEqual({
      kind: 'review',
      label: 'Revisar datos (2)',
      disabled: false,
      reason: 'Hay 2 datos por revisar antes de continuar.',
    })
  })

  it('ofrece reintentar cuando el catálogo falló', () => {
    expect(quoteAction(input({ catalogStatus: 'error' }))).toEqual({
      kind: 'retry',
      label: 'Reintentar precio',
      disabled: false,
      reason: 'No pudimos consultar el precio. Comprueba tu conexión e inténtalo de nuevo.',
    })
  })

  it('mantiene la compra y la descarga gobernadas por el permiso del servidor', () => {
    expect(quoteAction(input()).kind).toBe('buy')
    expect(quoteAction(input({ status: 'granted' }))).toEqual({
      kind: 'download',
      label: 'Descargar PDF (3)',
      disabled: false,
      reason: undefined,
    })
  })

  it('no bloquea una descarga ya pagada por un fallo del catálogo de precios', () => {
    expect(
      quoteAction(input({ status: 'granted', catalogStatus: 'error', hasProducts: false })),
    ).toEqual({
      kind: 'download',
      label: 'Descargar PDF (3)',
      disabled: false,
      reason: undefined,
    })
  })
})

describe('countQuoteErrors', () => {
  it('cuenta los errores de todas las líneas sin contar la clave items vacía', () => {
    const errors: QuoteValidationErrors = {
      seller: 'Escribe el nombre del negocio.',
      items: { a: { description: 'x', quantity: 'y' }, b: { unitPrice: 'z' } },
    }

    expect(countQuoteErrors(errors)).toBe(4)
  })
})

describe('omittedLinesLabel', () => {
  it('explica cuántas líneas se omiten del resumen', () => {
    expect(omittedLinesLabel(1)).toBe('Se omitirá 1 línea incompleta del resumen.')
    expect(omittedLinesLabel(2)).toBe('Se omitirán 2 líneas incompletas del resumen.')
    expect(omittedLinesLabel(0)).toBeUndefined()
  })
})
