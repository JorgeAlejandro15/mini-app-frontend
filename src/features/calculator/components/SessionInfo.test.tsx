// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { SessionInfo } from './SessionInfo'

describe('SessionInfo', () => {
  it('no deja aria-controls pendiente y cierra con fuera/Escape/retapa', async () => {
    const user = userEvent.setup()
    render(<SessionInfo />)
    const button = screen.getByRole('button', { name: 'Qué incluye' })

    expect(button.getAttribute('aria-controls')).toBeNull()
    await user.click(button)
    expect(screen.getByRole('tooltip').textContent).toContain('Pago único de 0,19 USD')
    expect(button.getAttribute('aria-controls')).toBe(screen.getByRole('tooltip').id)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(document.activeElement).toBe(button)

    await user.click(button)
    await user.click(document.body)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })
})
