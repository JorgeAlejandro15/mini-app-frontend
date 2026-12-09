import { describe, expect, it } from 'vitest'
import { pdfSafeText } from './text'

describe('pdfSafeText', () => {
  it('limpia caracteres que la fuente estándar no puede dibujar', () => {
    const safe = pdfSafeText('Camisa 👕 ñ € —')
    expect(safe).not.toContain('👕')
    expect(safe).toContain('ñ')
    expect(safe).toContain('€')
    expect(safe).toContain('—')
  })

  it('conserva los signos typográficos y elimina caracteres de control', () => {
    expect(pdfSafeText('“Hola” … –')).toBe('“Hola” … –')
    expect(pdfSafeText('a\u0000b\u0007c')).toBe('abc')
  })

  it('elimina los caracteres de control que WinAnsi no puede codificar', () => {
    expect(pdfSafeText('Camisa \u007f\u0080\u0081\u0085\u008f\u009f ¡ñ!')).toBe('Camisa  ¡ñ!')
  })
})
