import { describe, expect, it } from 'vitest'
import { MAX_QUOTE_ITEMS, canAddQuoteItem, createQuoteItem } from './constants'

describe('límite de productos de la cotización', () => {
  it('acepta añadir mientras haya menos de 20 productos', () => {
    expect(MAX_QUOTE_ITEMS).toBe(20)
    const items = Array.from({ length: MAX_QUOTE_ITEMS - 1 }, (_, index) =>
      createQuoteItem(`i${index + 1}`),
    )
    expect(canAddQuoteItem(items)).toBe(true)
  })

  it('bloquea añadir al llegar a 20 productos', () => {
    const items = Array.from({ length: MAX_QUOTE_ITEMS }, (_, index) =>
      createQuoteItem(`i${index + 1}`),
    )
    expect(canAddQuoteItem(items)).toBe(false)
  })
})
