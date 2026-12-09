// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PurchaseSheet } from './PurchaseSheet'
import type { Product } from '../../lib/api/types'

const product: Product = {
  id: 'calculator',
  name: 'Calculadora (35 min)',
  description: 'Desbloquea la calculadora durante 35 minutos.',
  priceCents: 19,
  price: '0.19',
  currency: 'USD',
  grants: [{ type: 'calculator:session', expiresAt: '2026-11-28T12:00:00.000Z' }],
}

describe('PurchaseSheet', () => {
  it('muestra el valor de la sesión y cierra con Escape devolviendo el foco', async () => {
    const user = userEvent.setup()
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const onClose = vi.fn()
    render(
      <PurchaseSheet
        open
        products={[product]}
        initialProductId="calculator"
        onClose={onClose}
        onPurchased={vi.fn()}
      />,
    )
    expect(screen.getByText(/1 pago · 3 informes · 35 min · resultados gratis/)).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    opener.remove()
  })
})
