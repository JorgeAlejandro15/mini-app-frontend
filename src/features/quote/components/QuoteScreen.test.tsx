// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { QuoteScreen } from './QuoteScreen'
import { createEmptyQuote, createQuoteItem, QUOTE_LIMIT_MESSAGE } from '../constants'
import { clearQuoteDraft, setQuoteDraft } from '../lib/quoteDraft'
import { clearReusableProducts, publishProduct } from '../../../lib/session/reusableProducts'

afterEach(() => {
  cleanup()
  clearQuoteDraft()
  clearReusableProducts()
})

function quoteWithItems(count: number) {
  const base = createEmptyQuote()
  return {
    ...base,
    items: Array.from({ length: count }, (_, index) => ({
      ...createQuoteItem(`i${index + 1}`),
      description: `Producto ${index + 1}`,
    })),
  }
}

describe('QuoteScreen', () => {
  it('renderiza la pantalla de cotización', () => {
    render(<QuoteScreen />)
    expect(screen.getByRole('heading', { name: 'Nueva cotización' })).toBeTruthy()
  })

  it('mantiene la barra de acción pegajosa por encima del nav', () => {
    render(<QuoteScreen />)
    const bar = document.querySelector('div.backdrop-blur-sm')
    expect(bar?.className).toContain('sticky')
    expect(bar?.className).toContain('z-20')
  })

  it('permite deshacer la eliminación de un producto', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Añadir producto' }))
    await user.click(screen.getByRole('button', { name: 'Eliminar producto 2' }))

    const undo = screen.getByRole('button', { name: /deshacer/i })
    await user.click(undo)

    expect(screen.getByText('Producto 2')).toBeTruthy()
  })

  it('usa un target de 48 px para eliminar un producto', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Añadir producto' }))
    const trash = screen.getByRole('button', { name: 'Eliminar producto 2' })
    expect(trash.className).toContain('size-12')
  })

  it('conserva los datos del cliente al quitarlo y volverlo a añadir', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Añadir cliente (opcional)' }))
    const input = screen.getByLabelText('Nombre del cliente')
    await user.type(input, 'Ana')
    await user.click(screen.getByRole('button', { name: 'Ocultar datos del cliente' }))
    await user.click(screen.getByRole('button', { name: 'Añadir cliente (opcional)' }))

    expect((screen.getByLabelText('Nombre del cliente') as HTMLInputElement).value).toBe('Ana')
  })

  it('muestra 20 de 20, deshabilita añadir y vuelve a habilitar al eliminar uno', async () => {
    const user = userEvent.setup()
    setQuoteDraft(quoteWithItems(20))
    render(<QuoteScreen />)

    expect(screen.getByText('20 de 20')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Añadir producto' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    expect(screen.getByText(QUOTE_LIMIT_MESSAGE)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Eliminar producto 20' }))
    expect(screen.getByText('19 de 20')).toBeTruthy()
    const add = screen.getByRole('button', { name: 'Añadir producto' }) as HTMLButtonElement
    expect(add.disabled).toBe(false)

    await user.click(add)
    expect(screen.getByText('20 de 20')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Añadir producto' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('no deja deshacer una eliminación tras volver a 20 con un producto manual', async () => {
    const user = userEvent.setup()
    setQuoteDraft(quoteWithItems(20))
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Eliminar producto 20' }))
    expect(screen.getByText('19 de 20')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Añadir producto' }))
    expect(screen.getByText('20 de 20')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
    expect(screen.queryByDisplayValue('Producto 20')).toBeNull()
  })

  it('no deja deshacer una eliminación tras volver a 20 con un producto reutilizable', async () => {
    const user = userEvent.setup()
    publishProduct({
      id: 'calc-1',
      name: 'Camisa',
      salePrice: '10',
      currency: 'CUP',
      source: 'calculator',
    })
    setQuoteDraft(quoteWithItems(20))
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Eliminar producto 20' }))
    expect(screen.getByText('19 de 20')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Añadir' }))
    expect(screen.getByText('20 de 20')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
    expect(screen.queryByDisplayValue('Producto 20')).toBeNull()
  })

  it('deshabilita los productos reutilizables al llegar a 20', async () => {
    const user = userEvent.setup()
    publishProduct({
      id: 'calc-1',
      name: 'Camisa',
      salePrice: '10',
      currency: 'CUP',
      source: 'calculator',
    })
    setQuoteDraft(quoteWithItems(20))
    render(<QuoteScreen />)

    const reusable = screen.getByRole('button', { name: 'Añadir' }) as HTMLButtonElement
    expect(reusable.disabled).toBe(true)
    expect(screen.getAllByText(QUOTE_LIMIT_MESSAGE).length).toBeGreaterThanOrEqual(1)

    await user.click(screen.getByRole('button', { name: 'Eliminar producto 20' }))
    const enabled = screen.getByRole('button', { name: 'Añadir' }) as HTMLButtonElement
    expect(enabled.disabled).toBe(false)
    await user.click(enabled)

    expect(screen.getByText('20 de 20')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Añadir' }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })
})
