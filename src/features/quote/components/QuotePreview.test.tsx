// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { calculateQuote } from '../lib/calculate'
import { createEmptyQuote } from '../constants'
import type { Quote } from '../types'
import { QuotePreview } from './QuotePreview'

afterEach(cleanup)

function fullQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    ...createEmptyQuote(),
    seller: { ...createEmptyQuote().seller, businessName: 'Taller Sur' },
    items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '0' }],
    ...overrides,
  }
}

describe('QuotePreview', () => {
  it('imprime siempre las filas que imprime el PDF', () => {
    render(<QuotePreview quote={fullQuote()} calculation={calculateQuote(fullQuote())} omittedCount={0} />)

    expect(screen.getByText('Subtotal')).toBeTruthy()
    expect(screen.getByText('Descuento')).toBeTruthy()
    expect(screen.getByText('Transporte')).toBeTruthy()
    expect(screen.getByText('Total')).toBeTruthy()
    expect(screen.getAllByText(/200,00 CUP/).length).toBeGreaterThan(0)
  })

  it('enlaza el estado vacío con el editor de productos', () => {
    const quote = fullQuote({ items: [] })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    const link = screen.getByRole('link', { name: 'Añadir producto' })
    expect(link.getAttribute('href')).toBe('#productos')
  })

  it('avisa de las líneas incompletas que no aparecen en el documento', () => {
    const quote = fullQuote()
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={1} />)

    expect(screen.getByText(/1 línea incompleta/)).toBeTruthy()
  })

  it('usa textos de al menos 12 px', () => {
    const quote = fullQuote({ conditions: 'Válida por 15 días.' })
    const { container } = render(
      <QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />,
    )

    expect(container.querySelector('.text-\\[11px\\]')).toBeNull()
    expect(screen.getByText(/Válida por 15 días/).className).toContain('text-xs')
  })

  it('usa tinta de contraste AA para el total y no trunca las condiciones', () => {
    const quote = fullQuote({ conditions: 'Válida por 15 días. '.repeat(12) })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.getByText('Total').parentElement?.querySelector('.text-positive-ink')).toBeTruthy()
    expect(screen.getByText(/Válida por 15 días/).className).not.toContain('line-clamp-3')
  })

  it('muestra el precio unitario y los datos de contacto que imprime el PDF', () => {
    const quote = fullQuote({
      seller: { ...createEmptyQuote().seller, businessName: 'Taller Sur', phone: '555' },
      client: { ...createEmptyQuote().client, name: 'Ana', email: 'ana@example.com' },
    })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.getByText(/100,00 CUP \/ u/)).toBeTruthy()
    expect(screen.getByText(/555/)).toBeTruthy()
    expect(screen.getByText(/ana@example\.com/)).toBeTruthy()
  })
})
