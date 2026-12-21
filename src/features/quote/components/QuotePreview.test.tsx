// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
    const quote = fullQuote({ globalDiscount: '10', transport: '20' })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.getByText('Subtotal')).toBeTruthy()
    expect(screen.getByText('Descuento')).toBeTruthy()
    expect(screen.getByText('Transporte')).toBeTruthy()
    expect(screen.getAllByText('Total').length).toBe(1)
    expect(screen.getByText('CUP')).toBeTruthy()
  })

  it('ofrece completar el producto desde el estado vacío', async () => {
    const user = userEvent.setup()
    const onEditProducts = vi.fn()
    const quote = fullQuote({ items: [] })
    render(
      <QuotePreview
        quote={quote}
        calculation={calculateQuote(quote)}
        omittedCount={0}
        onEditProducts={onEditProducts}
      />,
    )

    const button = screen.getByRole('button', { name: 'Completar producto' })
    expect(button.className).toContain('min-h-12')
    await user.click(button)
    expect(onEditProducts).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Subtotal')).toBeNull()
    expect(screen.queryByText('1 línea incompleta')).toBeNull()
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

    expect(screen.getByText(/100,00 \/ u/)).toBeTruthy()
    expect(screen.getByText(/100,00 \/ u/).textContent).not.toContain('CUP')
    expect(screen.getByText(/555/)).toBeTruthy()
    expect(screen.getByText(/ana@example\.com/)).toBeTruthy()
  })

  it('no imprime filas de descuento y transporte en cero', () => {
    const quote = fullQuote()
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.queryByText('Descuento')).toBeNull()
    expect(screen.queryByText('Transporte')).toBeNull()
    expect(screen.getByText('Subtotal')).toBeTruthy()
    expect(screen.getByText('Total')).toBeTruthy()
  })

  it('muestra el cliente si solo tiene correo y recorta las condiciones', () => {
    const quote = fullQuote({
      client: { ...createEmptyQuote().client, email: 'cliente@example.com' },
      conditions: '  Válida por 15 días.  ',
    })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.getByText('cliente@example.com')).toBeTruthy()
    expect(screen.getByText(/^Condiciones: Válida por 15 días\.$/).textContent).toBe(
      'Condiciones: Válida por 15 días.',
    )
  })

  it('permite partir líneas largas de contacto sin desbordar', () => {
    const quote = fullQuote({
      seller: { ...createEmptyQuote().seller, businessName: 'Taller Sur', phone: '555' },
    })
    render(<QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />)

    expect(screen.getByText(/555/).className).toContain('wrap-break-word')
  })

  it('ofrece el equivalente USD cuando la tasa es válida y muestra el importe al activarlo', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const quote = fullQuote()

    cleanup()
    render(
      <QuotePreview
        quote={quote}
        calculation={calculateQuote(quote)}
        omittedCount={0}
        includeUsd={false}
        onIncludeUsdChange={onChange}
      />,
    )
    const checkbox = screen.getByRole('checkbox', {
      name: 'Incluir equivalente en USD al compartir',
    })
    expect((checkbox as HTMLInputElement).checked).toBe(false)
    await user.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(true)

    cleanup()
    render(
      <QuotePreview
        quote={quote}
        calculation={calculateQuote(quote)}
        omittedCount={0}
        includeUsd
        onIncludeUsdChange={onChange}
      />,
    )
    expect(screen.getByText(/Equivalente:.*8,33 USD/)).toBeTruthy()
  })

  it('usa la escala tipográfica y las superficies del sistema', () => {
    const quote = fullQuote()
    const { container } = render(
      <QuotePreview quote={quote} calculation={calculateQuote(quote)} omittedCount={0} />,
    )

    expect(container.innerHTML).toContain('0.9375rem')
    expect(container.querySelector('.rounded-2xl')).toBeTruthy()
    expect(screen.getAllByText('Total').at(-1)?.parentElement?.className).toContain('bg-positive-soft')
    expect(screen.getByText('CUP').className).toContain('bg-brand-soft')
  })

  it('oculta la opción en USD o cuando la tasa no es válida', () => {
    for (const quote of [
      fullQuote({ currency: 'USD', usdRate: '1' }),
      fullQuote({ usdRate: '0' }),
    ]) {
      cleanup()
      render(
        <QuotePreview
          quote={quote}
          calculation={calculateQuote(quote)}
          omittedCount={0}
          includeUsd
          onIncludeUsdChange={vi.fn()}
        />,
      )
      expect(screen.queryByRole('checkbox')).toBeNull()
    }
  })
})
