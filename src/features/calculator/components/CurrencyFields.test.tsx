// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CurrencyFields } from './CurrencyFields'

afterEach(cleanup)

describe('CurrencyFields', () => {
  it('separa la etiqueta del valor y muestra un chevron de plegado', () => {
    render(
      <CurrencyFields
        currency="CUP"
        usdRate="24"
        errors={{}}
        onCurrencyChange={() => {}}
        onRateChange={() => {}}
        onTouch={() => {}}
      />,
    )

    const summary = document.querySelector('summary')
    const details = document.querySelector('details')

    expect(summary?.textContent).toContain('Moneda y tasa')
    expect(summary?.textContent).toContain('CUP · 1 USD = 24 CUP')
    expect(summary?.textContent).not.toContain('toca para editar')
    expect(summary?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(details?.className).toContain('group')
    expect(summary?.querySelector('svg')?.getAttribute('class')).toContain('group-open:rotate-180')
  })

  it('no muestra una tasa 24 inventada cuando el campo está vacío', () => {
    render(
      <CurrencyFields
        currency="EUR"
        usdRate=""
        errors={{}}
        onCurrencyChange={() => {}}
        onRateChange={() => {}}
        onTouch={() => {}}
      />,
    )
    expect(document.querySelector('summary')?.textContent).toContain('EUR · 1 USD = — EUR')
  })
})
