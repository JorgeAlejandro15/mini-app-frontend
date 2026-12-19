// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogProductGrid } from './CatalogProductGrid'
import type { Catalog } from '../types'

const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=='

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
      image: IMAGE,
    },
    {
      id: 'p2',
      name: 'Zapatos artesanales',
      description: 'De cuero.',
      price: '2400',
      category: 'Calzado',
    },
  ],
}

afterEach(cleanup)

describe('CatalogProductGrid', () => {
  it('usa categorías h2, productos h3 y precio con código de moneda', () => {
    render(<CatalogProductGrid catalog={catalog} />)

    expect(screen.getAllByRole('heading', { level: 2 })[0].textContent).toBe('Ropa')
    expect(screen.getAllByRole('heading', { level: 3 })[0].textContent).toBe('Camisa artesanal')
    expect(screen.getByText(/1\.850,00 CUP/)).toBeTruthy()
  })

  it('ofrece contactar por producto y pasa su nombre', async () => {
    const user = userEvent.setup()
    const onContact = vi.fn()
    render(<CatalogProductGrid catalog={catalog} onContact={onContact} />)

    await user.click(screen.getAllByRole('button', { name: 'Consultar este producto' })[0])
    expect(onContact).toHaveBeenCalledWith('Camisa artesanal')
  })

  it('no muestra el botón de contacto cuando no hay WhatsApp', () => {
    render(<CatalogProductGrid catalog={catalog} />)
    expect(screen.queryByRole('button', { name: 'Consultar este producto' })).toBeNull()
  })

  it('abre y cierra el visor al tocar la foto', async () => {
    const user = userEvent.setup()
    render(<CatalogProductGrid catalog={catalog} />)

    await user.click(screen.getByRole('button', { name: 'Ampliar imagen de Camisa artesanal' }))
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('muestra anclas de categoría cuando hay más de un grupo', () => {
    render(<CatalogProductGrid catalog={catalog} />)

    expect(screen.getByRole('link', { name: 'Ropa' }).getAttribute('href')).toBe('#categoria-ropa')
    expect(screen.getByRole('link', { name: 'Calzado' }).getAttribute('href')).toBe('#categoria-calzado')
  })

  it('da 48 px a las anclas y las vincula con su sección', () => {
    render(<CatalogProductGrid catalog={catalog} />)
    const link = screen.getByRole('link', { name: 'Ropa' })

    expect(link.className).toContain('min-h-12')
    expect(document.getElementById('categoria-ropa')).toBeTruthy()
    expect(document.getElementById('categoria-calzado')).toBeTruthy()
  })

  it('no pinta la navegación de categorías con un solo grupo', () => {
    render(<CatalogProductGrid catalog={{ ...catalog, products: [catalog.products[0]] }} />)
    expect(screen.queryByRole('navigation', { name: 'Categorías' })).toBeNull()
  })

  it('usa el ancla otros-productos cuando no hay categoría', () => {
    render(
      <CatalogProductGrid
        catalog={{
          ...catalog,
          products: [{ ...catalog.products[0], category: '' }],
        }}
      />,
    )
    expect(document.getElementById('otros-productos')).toBeTruthy()
  })

  it('usa el mensaje vacío que recibe', () => {
    render(
      <CatalogProductGrid
        catalog={{ ...catalog, products: [] }}
        emptyMessage="Este catálogo aún no tiene productos"
      />,
    )
    expect(screen.getByText('Este catálogo aún no tiene productos')).toBeTruthy()
  })
})
