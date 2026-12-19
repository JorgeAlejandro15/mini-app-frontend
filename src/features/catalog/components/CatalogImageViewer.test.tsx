// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CatalogProduct } from '../types'
import { CatalogImageViewer } from './CatalogImageViewer'

const IMAGE = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=='
const product: CatalogProduct = {
  id: 'p1',
  name: 'Camisa artesanal',
  description: '',
  price: '10',
  category: 'Ropa',
  image: IMAGE,
}

afterEach(cleanup)

function Harness() {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)}>Abrir</button>
      <CatalogImageViewer product={open ? product : null} onClose={() => setOpen(false)} />
    </>
  )
}

describe('CatalogImageViewer', () => {
  it('muestra la imagen completa en un diálogo modal', () => {
    render(<CatalogImageViewer product={product} onClose={() => {}} />)
    const dialog = screen.getByRole('dialog')

    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.textContent).toContain('Camisa artesanal')
    const image = dialog.querySelector('img')!
    expect(image.className).toContain('object-contain')
    expect(image.className).not.toContain('aspect-4/3')
  })

  it('cierra con Escape y devuelve el foco al botón que abrió', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    const opener = container.querySelector('button')!

    await user.click(opener)
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('cierra al tocar el fondo', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<CatalogImageViewer product={product} onClose={onClose} />)

    await user.click(screen.getByRole('dialog').parentElement!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('no renderiza nada sin producto o con una imagen inválida', () => {
    const { container } = render(
      <CatalogImageViewer product={{ ...product, image: 'nada' }} onClose={() => {}} />,
    )
    expect(container.firstElementChild).toBeNull()
  })

  it('mantiene el foco dentro del diálogo con Tab y Shift+Tab', async () => {
    const user = userEvent.setup()
    render(<CatalogImageViewer product={product} onClose={() => {}} />)
    const close = screen.getByRole('button', { name: 'Cerrar' })

    expect(document.activeElement).toBe(close)
    await user.tab()
    expect(document.activeElement).toBe(close)
    await user.tab({ shift: true })
    expect(document.activeElement).toBe(close)
  })

  it('no cierra al tocar dentro y bloquea el scroll mientras está abierto', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    const { unmount } = render(<CatalogImageViewer product={product} onClose={onClose} />)

    await user.click(screen.getByRole('dialog'))
    expect(onClose).not.toHaveBeenCalled()
    expect(document.body.style.overflow).toBe('hidden')
    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('aplica un scrim oscuro y safe areas en el overlay', () => {
    render(<CatalogImageViewer product={product} onClose={() => {}} />)
    const overlay = screen.getByRole('dialog').parentElement!

    expect(overlay.className).toContain('bg-black/60')
    expect(overlay.style.paddingTop).toContain('env(safe-area-inset-top)')
    expect(overlay.style.paddingLeft).toContain('env(safe-area-inset-left)')
  })

  it('no bloquea el scroll cuando la imagen es inválida', () => {
    render(<CatalogImageViewer product={{ ...product, image: 'nada' }} onClose={() => {}} />)
    expect(document.body.style.overflow).toBe('')
  })
})
