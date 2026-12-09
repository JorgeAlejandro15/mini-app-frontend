import { describe, expect, it } from 'vitest'
import { isUserCancelled, messageForApiError, messageForSdkError } from './errors'

describe('messageForSdkError', () => {
  it('no muestra mensaje de error cuando el usuario cancela', () => {
    expect(isUserCancelled({ code: 'USER_CANCELLED' })).toBe(true)
    expect(messageForSdkError({ code: 'USER_CANCELLED' })).toBe('')
  })

  it('explica en español una hoja ocupada y una sin conexión', () => {
    expect(messageForSdkError({ code: 'BUSY' })).toMatch(/otra hoja|espera/i)
    expect(messageForSdkError({ code: 'NETWORK' })).toMatch(/conexión/i)
  })

  it('usa un texto genérico para códigos desconocidos', () => {
    expect(messageForSdkError({ code: 'OTRO' })).toMatch(/no se pudo/i)
  })
})

describe('messageForApiError', () => {
  it('prefiere el mensaje público del backend', () => {
    expect(messageForApiError({ code: 'PAYMENT_CANCELLED', message: 'El pago fue cancelado.' })).toBe(
      'El pago fue cancelado.',
    )
  })

  it('da un texto seguro si no viene mensaje', () => {
    expect(messageForApiError({ code: 'PAYMENT_PROVIDER_ERROR' })).toMatch(/inténtalo/i)
  })

  it('explica que no quedan descargas incluidas en el pago', () => {
    expect(messageForApiError({ code: 'GRANT_EXHAUSTED' })).toMatch(/descargas/i)
  })
})
