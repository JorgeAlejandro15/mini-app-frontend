import { describe, expect, it } from 'vitest'
import {
  formatPayPrice,
  invalidItemsLabel,
  priceView,
  remainingMinutes,
  sessionTimeLabel,
  sessionWarning,
  sessionWarningMessage,
} from './statusView'

describe('statusView', () => {
  it('redondea el tiempo hacia arriba y avisa a 5 y 1 minutos', () => {
    expect(remainingMinutes(30_000)).toBe(1)
    expect(remainingMinutes(0)).toBe(0)
    expect(sessionWarning(5 * 60_000)).toBe('five')
    expect(sessionWarning(60_000)).toBe('one')
    expect(sessionWarning(10 * 60_000)).toBeNull()
  })

  it('muestra sesión terminada y menos de un minuto', () => {
    expect(sessionTimeLabel(0, true)).toBe('Sesión terminada')
    expect(sessionTimeLabel(30_000, false)).toBe('Queda menos de 1 min')
  })

  it('el aviso coincide con el contador en todo el rango final', () => {
    expect(sessionWarningMessage(4 * 60_000 + 30_000, false)).toBe(
      'Quedan 5 min. Descarga tu informe PDF.',
    )
    expect(sessionWarningMessage(1 * 60_000 + 30_000, false)).toBe(
      'Quedan 2 min. Descarga tu informe PDF.',
    )
    expect(sessionWarningMessage(30_000, false)).toBe(
      'Queda menos de 1 min. Descarga tu informe PDF.',
    )
    expect(sessionWarningMessage(64_000, false)).toBe(
      'Quedan 2 min. Descarga tu informe PDF.',
    )
    expect(sessionWarningMessage(10 * 60_000, false)).toBeUndefined()
    expect(sessionWarningMessage(0, false)).toBeUndefined()
  })

  it('solo avisa de sesión terminada cuando el permiso realmente venció', () => {
    expect(sessionWarningMessage(0, true, '0,25 USD')).toBe(
      'La sesión terminó. Tus datos siguen aquí. Reactiva la descarga por 0,25 USD.',
    )
  })

  it('concordancia singular en el minuto exacto', () => {
    expect(sessionTimeLabel(60_000, false)).toBe('Queda 1 min')
  })

  it('formatea el precio de compra con código USD', () => {
    expect(formatPayPrice('0.19')).toBe('0,19 USD')
  })

  it('concordancia singular y plural en el aviso de ítems incompletos', () => {
    expect(invalidItemsLabel(1, 'Revisar')).toBe('Revisar 1 ítem incompleto')
    expect(invalidItemsLabel(2, 'Revisa')).toBe('Revisa 2 ítems incompletos')
  })

  it('el precio solo bloquea cuando la sesión está bloqueada', () => {
    expect(priceView('error', null, false)).toEqual({
      label: 'Descargar informe PDF',
      disabled: false,
      retry: false,
    })
    expect(priceView('error', null, true)).toEqual({
      label: 'No pudimos consultar el importe a pagar · Reintentar',
      disabled: false,
      retry: true,
    })
    expect(priceView('loading', null, true).disabled).toBe(true)
  })
})
