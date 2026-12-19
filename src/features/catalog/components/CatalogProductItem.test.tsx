// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CatalogProduct } from '../types'
import { CatalogProductItem } from './CatalogProductItem'

const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=='
const product: CatalogProduct = {
  id: 'p1',
  name: 'Camisa',
  description: 'Hecha a mano',
  price: '1850',
  category: 'Ropa',
  image: IMAGE,
}

afterEach(cleanup)

describe('CatalogProductItem', () => {
  it('abre la imagen desde un botón con la foto contenida', async () => {
    const user = userEvent.setup()
    const onImageClick = vi.fn()
    render(<CatalogProductItem product={product} currency="CUP" onImageClick={onImageClick} />)

    const button = screen.getByRole('button', { name: 'Ampliar imagen de Camisa' })
    expect(button.querySelector('img')!.className).toContain('object-contain')
    await user.click(button)
    expect(onImageClick).toHaveBeenCalledTimes(1)
  })

  it('no ofrece ampliar cuando no hay imagen válida', () => {
    render(
      <CatalogProductItem
        product={{ ...product, image: undefined }}
        currency="CUP"
        onImageClick={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: /Ampliar imagen/ })).toBeNull()
  })

  it('expande y contrae la descripción', async () => {
    const user = userEvent.setup()
    const long = 'x'.repeat(200)
    render(
      <CatalogProductItem
        product={{ ...product, description: long }}
        currency="CUP"
        onImageClick={() => {}}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Ver más' }))
    expect(screen.getByRole('button', { name: 'Ver menos' })).toBeTruthy()
    expect(screen.getByText(long).className).not.toContain('line-clamp-3')
    await user.click(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.getByText(long).className).toContain('line-clamp-3')
  })

  it('muestra «Precio a consultar» cuando el precio no es válido', () => {
    render(
      <CatalogProductItem
        product={{ ...product, price: 'abc' }}
        currency="CUP"
        onImageClick={() => {}}
      />,
    )
    expect(screen.getByText('Precio a consultar').className).toContain('text-muted')
  })

  it('rechaza como precio inválido cero, negativos y más de dos decimales', () => {
    for (const price of ['0', '-5', '12.3456']) {
      const { unmount } = render(
        <CatalogProductItem
          product={{ ...product, price }}
          currency="CUP"
          onImageClick={() => {}}
        />,
      )
      expect(screen.getByText('Precio a consultar')).toBeTruthy()
      unmount()
    }
  })

  it('no ofrece «Ver más» en una descripción corta', () => {
    render(
      <CatalogProductItem product={product} currency="CUP" onImageClick={() => {}} />,
    )
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull()
  })

  it('da 48 px al toggle y expone su estado', async () => {
    const user = userEvent.setup()
    const long = 'x'.repeat(200)
    render(
      <CatalogProductItem
        product={{ ...product, description: long }}
        currency="CUP"
        onImageClick={() => {}}
      />,
    )
    const toggle = screen.getByRole('button', { name: 'Ver más' })
    expect(toggle.className).toContain('min-h-12')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Ver menos' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('muestra el precio válido con el token de texto positivo', () => {
    render(<CatalogProductItem product={product} currency="CUP" onImageClick={() => {}} />)
    expect(screen.getByText(/1\.850,00 CUP/).className).toContain('text-positive-ink')
  })

  it('ofrece contactar solo cuando hay WhatsApp', () => {
    const { rerender } = render(
      <CatalogProductItem product={product} currency="CUP" onImageClick={() => {}} />,
    )
    expect(screen.queryByRole('button', { name: 'Consultar este producto' })).toBeNull()

    rerender(
      <CatalogProductItem
        product={product}
        currency="CUP"
        onImageClick={() => {}}
        onContact={() => {}}
      />,
    )
    expect(screen.getByRole('button', { name: 'Consultar este producto' })).toBeTruthy()
  })
})
