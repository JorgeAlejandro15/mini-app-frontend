import { describe, expect, it } from 'vitest'
import { NAV_ITEMS, isActiveNavItem } from './navigation'

describe('NAV_ITEMS', () => {
  it('incluye las cuatro herramientas', () => {
    expect(NAV_ITEMS).toEqual(['home', 'calculator', 'catalog', 'quote'])
  })
})

describe('isActiveNavItem', () => {
  it('marca solo la vista activa', () => {
    expect(isActiveNavItem('quote', 'quote')).toBe(true)
    expect(isActiveNavItem('quote', 'home')).toBe(false)
  })
})
