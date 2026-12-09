// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEmptyQuote } from '../constants'
import { SellerClientForm } from './SellerClientForm'

afterEach(cleanup)

function renderForm(hasClient = false) {
  const quote = createEmptyQuote()
  const onHasClientChange = vi.fn()
  render(
    <SellerClientForm
      seller={quote.seller}
      client={quote.client}
      hasClient={hasClient}
      onHasClientChange={onHasClientChange}
      onSellerChange={vi.fn()}
      onClientChange={vi.fn()}
    />,
  )
  return { onHasClientChange }
}

describe('SellerClientForm', () => {
  it('corrige la tilde de «Quién cotiza»', () => {
    renderForm()
    expect(screen.getByText('Quién cotiza')).toBeTruthy()
  })

  it('llama «Ocultar» al botón que solo esconde los datos del cliente', () => {
    renderForm(true)
    expect(screen.getByRole('button', { name: 'Ocultar datos del cliente' })).toBeTruthy()
  })

  it('plega los datos de contacto opcionales del negocio', () => {
    renderForm()
    const summary = screen.getByText('Más datos del negocio')
    expect(summary.className).toContain('min-h-12')
    expect(screen.getByLabelText('Teléfono').closest('details')?.open).toBe(false)
  })
})
