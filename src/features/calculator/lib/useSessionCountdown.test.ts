// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSessionCountdown } from './useSessionCountdown'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('useSessionCountdown', () => {
  it('usa un tick de 1 s en el último minuto y de 30 s fuera de él', () => {
    const setInterval = vi.spyOn(window, 'setInterval')
    const now = Date.now()
    const far = new Date(now + 5 * 60_000).toISOString()
    const near = new Date(now + 30_000).toISOString()

    const { rerender } = renderHook(({ expiresAt }) => useSessionCountdown(expiresAt), {
      initialProps: { expiresAt: far },
    })
    expect(setInterval).toHaveBeenCalledWith(expect.any(Function), 30_000)

    rerender({ expiresAt: near })
    expect(setInterval).toHaveBeenCalledWith(expect.any(Function), 1_000)
  })
})
