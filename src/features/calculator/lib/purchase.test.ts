import { describe, expect, it } from 'vitest'
import { calculatorPurchaseAction } from './purchase'

describe('calculatorPurchaseAction', () => {
  it('deshabilita la compra cuando el backend no dio el precio', () => {
    const action = calculatorPurchaseAction({
      status: 'locked',
      hasItems: true,
      price: null,
      expired: false,
    })
    expect(action.disabled).toBe(false)
    expect(action.opensSheet).toBe(false)
    expect(action.retryPrice).toBe(true)
    expect(action.label).toBe('No pudimos consultar el importe a pagar · Reintentar')
  })

  it('deshabilita la acción cuando no hay ítems', () => {
    const action = calculatorPurchaseAction({
      status: 'locked',
      hasItems: false,
      price: '0,19 USD',
      expired: false,
    })
    expect(action.disabled).toBe(true)
    expect(action.label).toBe('Añade un ítem para empezar')
  })

  it('permite pagar con el precio del backend e incluye el informe', () => {
    const action = calculatorPurchaseAction({
      status: 'locked',
      hasItems: true,
      price: '0,19 USD',
      expired: true,
    })
    expect(action.disabled).toBe(false)
    expect(action.opensSheet).toBe(true)
    expect(action.retryPrice).toBe(false)
    expect(action.label).toBe('Pagar 0,19 USD · informe incluido')
  })

  it('descarga con permiso concedido y espera mientras comprueba', () => {
    expect(
      calculatorPurchaseAction({ status: 'granted', hasItems: true, price: '0,19 USD', expired: false }).label,
    ).toBe('Descargar informe PDF')
    expect(
      calculatorPurchaseAction({ status: 'checking', hasItems: true, price: '0,19 USD', expired: false }).disabled,
    ).toBe(true)
  })
})
