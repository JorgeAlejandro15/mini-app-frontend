// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { nextQuoteField } from './focus'

function field(name: string, hidden = false): HTMLInputElement {
  const input = document.createElement('input')
  input.dataset.field = name
  if (hidden) {
    const details = document.createElement('details')
    details.append(input)
    document.body.append(details)
  } else {
    document.body.append(input)
  }
  return input
}

describe('nextQuoteField', () => {
  it('devuelve el siguiente campo visible', () => {
    const first = field('a')
    const second = field('b')
    const third = field('c')

    expect(nextQuoteField([first, second, third], first)).toBe(second)
  })

  it('ignora los campos dentro de un bloque plegado', () => {
    const first = field('a')
    const hidden = field('b', true)
    const third = field('c')

    expect(nextQuoteField([first, hidden, third], first)).toBe(third)
  })

  it('devuelve undefined en el último campo', () => {
    const first = field('a')

    expect(nextQuoteField([first], first)).toBeUndefined()
  })
})
