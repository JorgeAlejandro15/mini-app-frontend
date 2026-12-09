import { describe, expect, it } from 'vitest'
import { clearQuoteDraft, getQuoteDraft, setQuoteDraft } from './quoteDraft'

describe('quoteDraft', () => {
  it('guarda la cotización solo en memoria de sesión', () => {
    clearQuoteDraft()
    expect(getQuoteDraft()).toBeNull()

    const quote = { seller: { businessName: 'Taller Sur' } }
    setQuoteDraft(quote as never)
    expect(getQuoteDraft()).toBe(quote)

    clearQuoteDraft()
    expect(getQuoteDraft()).toBeNull()
  })
})
