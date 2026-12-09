// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { OperatingExpensesFields } from './OperatingExpensesFields'

afterEach(cleanup)

describe('OperatingExpensesFields', () => {
  it('separa el título del importe y muestra un chevron de plegado', () => {
    render(
      <OperatingExpensesFields
        value={{ monthlyFixedCosts: '', monthlyBillableHours: '' }}
        errors={{}}
        onChange={() => {}}
        onTouch={() => {}}
      />,
    )

    const summary = document.querySelector('summary')
    const details = document.querySelector('details')

    expect(summary?.textContent).toContain('Gastos operativos')
    expect(summary?.textContent).toContain('Sin datos')
    expect(summary?.textContent).not.toContain('toca para editar')
    expect(summary?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(details?.className).toContain('group')
    expect(summary?.querySelector('svg')?.getAttribute('class')).toContain('group-open:rotate-180')
  })
})
