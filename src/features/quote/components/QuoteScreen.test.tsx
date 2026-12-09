// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { QuoteScreen } from './QuoteScreen'
import { clearQuoteDraft } from '../lib/quoteDraft'

afterEach(() => {
  cleanup()
  clearQuoteDraft()
})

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
})
