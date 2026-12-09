import { describe, expect, it } from 'vitest'
import { safeFileName } from './contracts'

describe('safeFileName', () => {
  it('elimina overrides bidireccionales', () => {
    expect(safeFileName('a\u202Eb.pdf')).toBe('ab.pdf')
  })

  it('reemplaza controles C0 y C1', () => {
    expect(safeFileName('a\u0000b\u009Bc.pdf')).toBe('a-b-c.pdf')
  })

  it('quita rutas y conserva el nombre final', () => {
    expect(safeFileName('C:\\ruta/archivo.pdf')).toBe('archivo.pdf')
  })

  it('trunca conservando la extensión', () => {
    const result = safeFileName(`${'a'.repeat(200)}.pdf`)

    expect(result).toHaveLength(120)
    expect(result.endsWith('.pdf')).toBe(true)
  })

  it('usa archivo cuando solo quedan controles de formato', () => {
    expect(safeFileName('\u202E')).toBe('archivo')
  })
})
