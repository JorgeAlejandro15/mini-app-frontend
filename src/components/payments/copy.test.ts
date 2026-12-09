import { describe, expect, it } from 'vitest'
import { purchaseCopy, purchaseView, sdkAvailabilityMessage } from './copy'

describe('purchaseCopy', () => {
  it('explica cada fase con texto en español', () => {
    expect(purchaseCopy('creating')).toMatch(/factura/i)
    expect(purchaseCopy('paying')).toMatch(/QvaPay/i)
    expect(purchaseCopy('verifying')).toMatch(/confirm/i)
    expect(purchaseCopy('success')).toMatch(/confirmado/i)
  })

  it('la cancelación no se presenta como error', () => {
    const text = purchaseCopy('cancelled')
    expect(text).toMatch(/cancelado/i)
    expect(text).not.toMatch(/error|falló/i)
  })

  it('muestra el mensaje concreto cuando llega del backend o del SDK', () => {
    expect(purchaseCopy('error', 'El pago fue cancelado.')).toBe('El pago fue cancelado.')
  })
})

describe('purchaseView', () => {
  it('marca el progreso como tal', () => {
    expect(purchaseView('creating')).toEqual({ text: 'Preparando la factura…', tone: 'progress' })
    expect(purchaseView('paying').tone).toBe('progress')
    expect(purchaseView('verifying').tone).toBe('progress')
  })

  it('usa el mensaje concreto solo en error y pendiente', () => {
    expect(purchaseView('error', 'No hay conexión con QvaPay.')).toEqual({
      text: 'No hay conexión con QvaPay.',
      tone: 'error',
    })
    expect(purchaseView('pending', 'Confirmando con el banco…')).toEqual({
      text: 'Confirmando con el banco…',
      tone: 'notice',
    })
  })

  it('ignora un mensaje huésped en el resto de fases', () => {
    for (const phase of ['idle', 'creating', 'paying', 'verifying', 'cancelled', 'success'] as const) {
      expect(purchaseView(phase, 'error viejo').text).not.toBe('error viejo')
    }
  })

  it('la cancelación no es un error y el éxito es positivo', () => {
    expect(purchaseView('cancelled').tone).toBe('notice')
    expect(purchaseView('cancelled').text).toMatch(/cancelado/i)
    expect(purchaseView('success').tone).toBe('success')
  })
})

describe('sdkAvailabilityMessage', () => {
  it('fuera del simulador explica que hay que usar la app', () => {
    expect(sdkAvailabilityMessage(false)).toMatch(/dentro de QvaPay/i)
  })

  it('dentro de QvaPay no muestra aviso', () => {
    expect(sdkAvailabilityMessage(true)).toBe('')
  })
})
