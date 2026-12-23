import { describe, expect, it } from 'vitest'
import { formatPdfDate } from './footer'

describe('formatPdfDate', () => {
  it('formatea la fecha UTC como dd/mm/aaaa', () => {
    expect(formatPdfDate(new Date('2026-11-27T00:00:00.000Z'))).toBe('27/11/2026')
    expect(formatPdfDate(new Date('2026-01-05T00:00:00.000Z'))).toBe('05/01/2026')
  })

  it('usa el día UTC aunque la hora local caiga en otro día', () => {
    expect(formatPdfDate(new Date('2026-11-27T23:30:00.000-05:00'))).toBe('28/11/2026')
  })
})
