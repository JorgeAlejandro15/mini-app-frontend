// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { focusItemTarget } from './focus'

describe('focusItemTarget', () => {
  it('enfoca el chip del ítem tras eliminar', () => {
    document.body.innerHTML = '<button id="item-tab-a"></button><button id="item-tab-b"></button>'
    focusItemTarget('b', false)
    expect(document.activeElement?.id).toBe('item-tab-b')
  })

  it('enfoca el botón del estado vacío al borrar el último', () => {
    document.body.innerHTML = '<button id="item-tab-a"></button><button data-empty-add="true"></button>'
    focusItemTarget('', true)
    expect(document.activeElement?.getAttribute('data-empty-add')).toBe('true')
  })
})
