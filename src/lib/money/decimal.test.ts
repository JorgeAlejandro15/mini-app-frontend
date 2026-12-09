import { describe, expect, it } from 'vitest'
import { tryParseDecimal } from './decimal'

describe('tryParseDecimal', () => {
  it('interpreta el punto como separador de miles cuando agrupa tres dígitos', () => {
    expect(tryParseDecimal('1.000')?.toString()).toBe('1000')
    expect(tryParseDecimal('10.000')?.toString()).toBe('10000')
    expect(tryParseDecimal('1.000.000')?.toString()).toBe('1000000')
    expect(tryParseDecimal('-1.000')?.toString()).toBe('-1000')
  })

  it('mantiene el punto como decimal cuando no agrupa miles', () => {
    expect(tryParseDecimal('1234.56')?.toString()).toBe('1234.56')
    expect(tryParseDecimal('1234.567')?.toString()).toBe('1234.567')
    expect(tryParseDecimal('0.5')?.toString()).toBe('0.5')
    expect(tryParseDecimal('0.500')?.toString()).toBe('0.5')
    expect(tryParseDecimal('1.2345')?.toString()).toBe('1.2345')
  })

  it('acepta coma decimal y ambos separadores', () => {
    expect(tryParseDecimal('1234,56')?.toString()).toBe('1234.56')
    expect(tryParseDecimal('0,500')?.toString()).toBe('0.5')
    expect(tryParseDecimal('1,000')?.toString()).toBe('1')
    expect(tryParseDecimal('1,999')?.toString()).toBe('1.999')
    expect(tryParseDecimal('99,999')?.toString()).toBe('99.999')
    expect(tryParseDecimal('1.234,56')?.toString()).toBe('1234.56')
    expect(tryParseDecimal('1,234.56')?.toString()).toBe('1234.56')
    expect(tryParseDecimal('1,000,000')).toBeNull()
  })

  it('rechaza agrupaciones de miles mal formadas', () => {
    expect(tryParseDecimal('1.23.456')).toBeNull()
    expect(tryParseDecimal('1,23,456')).toBeNull()
    expect(tryParseDecimal('1.23,45')).toBeNull()
  })
})
