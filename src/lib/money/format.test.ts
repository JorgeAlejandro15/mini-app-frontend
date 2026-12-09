import { describe, expect, it } from 'vitest'
import { Decimal } from './decimal'
import { formatAmount, formatMoneyWithCode } from './format'

describe('formatMoneyWithCode', () => {
  it('añade el código ISO para una moneda con símbolo compartido', () => {
    expect(formatMoneyWithCode(new Decimal('1380'), 'CUP')).toBe('$\u00a01.380,00 CUP')
  })

  it('identifica el USD en un bloque de totales convertidos', () => {
    expect(formatMoneyWithCode(new Decimal('57.5'), 'USD')).toBe('$\u00a057,50 USD')
  })

  it('respeta el número de decimales solicitado', () => {
    expect(formatMoneyWithCode(new Decimal('57.5'), 'USD', 0)).toBe('$\u00a058 USD')
  })
})

describe('formatAmount', () => {
  it('no muestra -0,00 cuando el valor redondeado es cero', () => {
    expect(formatAmount(new Decimal('-0.001'), 2)).toBe('0,00')
    expect(formatAmount(new Decimal('-0.01'), 2)).toBe('-0,01')
  })
})
