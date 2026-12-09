// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogProductGrid } from './CatalogProductGrid'
import type { Catalog } from '../types'

const catalog: Catalog = {
  businessName: 'Taller Sur',
  description: '',
  currency: 'CUP',
  contactWhatsapp: '+535551234',
  products: [
    {
      id: 'p1',
      name: 'Camisa artesanal',
      description: 'Hecha a mano con materiales seleccionados.',
      price: '1850',
      category: 'Ropa',
    },
  ],
}

afterEach(cleanup)

describe('CatalogProductGrid', () => {
  it('usa categorías h2, productos h3 y precio con código de moneda', () => {
    render(<CatalogProductGrid catalog={catalog} />)

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Ropa')
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe('Camisa artesanal')
    expect(screen.getByText(/1\.850,00 CUP/)).toBeTruthy()
  })

  it('ofrece contactar por producto y pasa su nombre', async () => {
    const user = userEvent.setup()
    const onContact = vi.fn()
    render(<CatalogProductGrid catalog={catalog} onContact={onContact} />)

    await user.click(screen.getByRole('button', { name: 'Consultar este producto' }))
    expect(onContact).toHaveBeenCalledWith('Camisa artesanal')
  })

  it('no muestra el botón de contacto cuando no hay WhatsApp', () => {
    render(<CatalogProductGrid catalog={catalog} />)
    expect(screen.queryByRole('button', { name: 'Consultar este producto' })).toBeNull()
  })
})
