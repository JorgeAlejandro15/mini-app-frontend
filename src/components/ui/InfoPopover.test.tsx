// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InfoPopover } from './InfoPopover'

afterEach(cleanup)

function openHint(user: ReturnType<typeof userEvent.setup>, label = 'Explicar prueba') {
  return user.click(screen.getByRole('button', { name: label }))
}

describe('InfoPopover', () => {
  it('abre al activar el botón y expone el tooltip con ARIA', async () => {
    const user = userEvent.setup()
    render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)

    const button = screen.getByRole('button', { name: 'Explicar prueba' })
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(button.getAttribute('aria-controls')).toBeNull()

    await openHint(user)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.textContent).toBe('Explicación de prueba')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(button.getAttribute('aria-controls')).toBe(tooltip.id)
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id)
  })

  it('cierra con Escape y mantiene el foco en el botón', async () => {
    const user = userEvent.setup()
    render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)
    const button = screen.getByRole('button', { name: 'Explicar prueba' })

    await openHint(user)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(document.activeElement).toBe(button)
  })

  it('cierra con un toque fuera', async () => {
    const user = userEvent.setup()
    render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)

    await openHint(user)
    await user.click(document.body)

    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('no propaga el clic al contenedor interactivo', async () => {
    const user = userEvent.setup()
    const onParentClick = vi.fn()
    render(
      <div onClick={onParentClick}>
        <InfoPopover text="Explicación de prueba" label="Explicar prueba" />
      </div>,
    )

    await openHint(user)

    expect(onParentClick).not.toHaveBeenCalled()
  })

  it('usa tarjeta absoluta, icono de 18 px y target de 48 px', async () => {
    const user = userEvent.setup()
    render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)

    const button = screen.getByRole('button', { name: 'Explicar prueba' })
    await openHint(user)

    const tooltip = screen.getByRole('tooltip')
    expect(tooltip.className).toContain('absolute')
    expect(tooltip.className).not.toContain('fixed')
    expect(button.className).toContain('size-12')
    expect(button.querySelector('svg')?.getAttribute('width')).toBe('18')
  })

  it('abre arriba del icono a 320 px para no tapar los controles de debajo', async () => {
    const user = userEvent.setup()
    const originalWidth = window.innerWidth
    const originalHeight = window.innerHeight
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 320 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 640 })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Explicar prueba' || this.className?.includes?.('relative inline-flex')) {
        return { left: 115, top: 219, right: 163, bottom: 267, width: 48, height: 48, x: 115, y: 219, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 11, top: 275, right: 267, bottom: 340, width: 256, height: 65, x: 11, y: 275, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(
        <InfoPopover
          text="Explicación de prueba"
          label="Explicar prueba"
          avoidRect={() => ({ top: 297, bottom: 345 })}
        />,
      )
      await openHint(user)
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.style.top).toBe('')
      expect(tooltip.style.bottom).toBe('56px')
      expect(tooltip.querySelector('span[aria-hidden="true"]')).not.toBeNull()
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    }
  })

  it('mantiene la tarjeta dentro del viewport aunque no quepa en ningún lado', async () => {
    const user = userEvent.setup()
    const originalWidth = window.innerWidth
    const originalHeight = window.innerHeight
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 320 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 80 })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Explicar prueba' || this.className?.includes?.('relative inline-flex')) {
        return { left: 100, top: 10, right: 148, bottom: 58, width: 48, height: 48, x: 100, y: 10, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 40, top: 0, right: 296, bottom: 65, width: 256, height: 65, x: 40, y: 0, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)
      await openHint(user)
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.style.top).toBe('-2px')
      expect(tooltip.style.bottom).toBe('')
      expect(tooltip.style.maxHeight).toBe('64px')
      expect(tooltip.style.overflowY).toBe('auto')
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    }
  })

  it('respeta el lado preferido cuando caben tanto arriba como abajo', async () => {
    const user = userEvent.setup()
    const originalWidth = window.innerWidth
    const originalHeight = window.innerHeight
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Explicar prueba' || this.className?.includes?.('relative inline-flex')) {
        return { left: 160, top: 300, right: 208, bottom: 348, width: 48, height: 48, x: 160, y: 300, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 80, top: 356, right: 336, bottom: 421, width: 256, height: 65, x: 80, y: 356, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(
        <InfoPopover
          text="Explicación de prueba"
          label="Explicar prueba"
          preferredSide="top"
        />,
      )
      await openHint(user)
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.style.top).toBe('')
      expect(tooltip.style.bottom).toBe('56px')
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    }
  })

  it('muestra la flecha solo cuando la tarjeta puede centrarse bajo el icono', async () => {
    const user = userEvent.setup()
    const originalWidth = window.innerWidth
    const originalHeight = window.innerHeight
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 768 })
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Explicar prueba' || this.className?.includes?.('relative inline-flex')) {
        return { left: 614, top: 100, right: 662, bottom: 148, width: 48, height: 48, x: 614, y: 100, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 510, top: 156, right: 766, bottom: 221, width: 256, height: 65, x: 510, y: 156, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(<InfoPopover text="Explicación de prueba" label="Explicar prueba" />)
      await openHint(user)
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.querySelector('span[aria-hidden="true"]')).not.toBeNull()
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight })
    }
  })

  it('la variante bar ancla la tarjeta arriba a la derecha sin coordenadas calculadas', async () => {
    const user = userEvent.setup()
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Qué incluye' || this.className?.includes?.('relative inline-flex')) {
        return { left: 240, top: 254, right: 288, bottom: 302, width: 48, height: 48, x: 240, y: 254, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 32, top: 162, right: 288, bottom: 247, width: 256, height: 85, x: 32, y: 162, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(<InfoPopover text="Explicación de prueba" label="Qué incluye" variant="bar" />)
      await openHint(user, 'Qué incluye')
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.className).toContain('bottom-full')
      expect(tooltip.className).toContain('right-0')
      expect(tooltip.getAttribute('style')).toBeNull()
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
    }
  })

  it('la variante bar muestra la etiqueta visible junto al icono', async () => {
    const user = userEvent.setup()
    render(<InfoPopover text="Explicación de prueba" label="Qué incluye" variant="bar" />)

    await openHint(user, 'Qué incluye')
    const button = screen.getByRole('button', { name: 'Qué incluye' })

    expect(button.textContent).toContain('Qué incluye')
    expect(button.className).toContain('min-h-12')
    expect(button.className).not.toContain('size-12')
  })

  it('no se comprime como ítem flex y la etiqueta no se parte', () => {
    render(<InfoPopover text="Explicación de prueba" label="Qué incluye" variant="bar" />)
    const button = screen.getByRole('button', { name: 'Qué incluye' })
    const root = button.parentElement
    const label = button.querySelector('span[aria-hidden="true"]')

    expect(root?.className).toContain('shrink-0')
    expect(label?.className).toContain('whitespace-nowrap')
  })

  it('la variante bar cae abajo cuando no cabe encima', async () => {
    const user = userEvent.setup()
    const originalRect = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function () {
      const label = this.getAttribute?.('aria-label')
      if (label === 'Qué incluye' || this.className?.includes?.('relative inline-flex')) {
        return { left: 240, top: 10, right: 288, bottom: 58, width: 48, height: 48, x: 240, y: 10, toJSON() {} }
      }
      if (this.getAttribute?.('role') === 'tooltip') {
        return { left: 32, top: 100, right: 288, bottom: 185, width: 256, height: 85, x: 32, y: 100, toJSON() {} }
      }
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }
    }

    try {
      render(<InfoPopover text="Explicación de prueba" label="Qué incluye" variant="bar" />)
      await openHint(user, 'Qué incluye')
      const tooltip = screen.getByRole('tooltip')

      expect(tooltip.className).toContain('top-full')
      expect(tooltip.className).not.toContain('bottom-full')
    } finally {
      HTMLElement.prototype.getBoundingClientRect = originalRect
    }
  })
})
