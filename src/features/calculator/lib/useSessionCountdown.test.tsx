// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessionCountdown } from './useSessionCountdown'

const START = new Date('2026-12-20T12:00:00.000Z').getTime()
const MINUTE = 60_000

// El reloj compartido es de módulo; cada renderHook lo refresca al montar.
describe('useSessionCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(START)
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('no suma un minuto extra cuando aparece una sesión nueva', () => {
    const { result, rerender } = renderHook(
      ({ expiresAt }: { expiresAt?: string }) => useSessionCountdown(expiresAt),
      { initialProps: { expiresAt: undefined as string | undefined } },
    )

    act(() => {
      vi.setSystemTime(START + 20_000)
    })
    const expiresAt = new Date(START + 20_000 + 30 * MINUTE).toISOString()
    rerender({ expiresAt })

    expect(result.current.remainingMs).toBe(30 * MINUTE)
    expect(result.current.remainingMinutes).toBe(30)
  })

  it('actualiza el tiempo cada 30 segundos', () => {
    const expiresAt = new Date(START + 31 * MINUTE).toISOString()
    const { result } = renderHook(() => useSessionCountdown(expiresAt))

    expect(result.current.remainingMs).toBe(31 * MINUTE)

    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(result.current.remainingMs).toBe(31 * MINUTE - 30_000)
  })

  it('refresca al volver a la pestaña y al recuperar el foco', () => {
    const expiresAt = new Date(START + 10 * MINUTE).toISOString()
    const { result } = renderHook(() => useSessionCountdown(expiresAt))

    act(() => {
      vi.setSystemTime(START + 2 * MINUTE)
      window.dispatchEvent(new Event('visibilitychange'))
    })
    expect(result.current.remainingMs).toBe(8 * MINUTE)

    act(() => {
      vi.setSystemTime(START + 4 * MINUTE)
      window.dispatchEvent(new Event('focus'))
    })
    expect(result.current.remainingMs).toBe(6 * MINUTE)
  })

  it('comparte el reloj entre suscriptores y sigue activo al desmontar uno', () => {
    const expiresAt = new Date(START + 31 * MINUTE).toISOString()
    const first = renderHook(() => useSessionCountdown(expiresAt))
    const second = renderHook(() => useSessionCountdown(expiresAt))

    act(() => {
      vi.advanceTimersByTime(30_000)
    })
    expect(first.result.current.remainingMs).toBe(31 * MINUTE - 30_000)
    expect(second.result.current.remainingMs).toBe(31 * MINUTE - 30_000)

    first.unmount()
    act(() => {
      vi.advanceTimersByTime(30_000)
    })

    expect(second.result.current.remainingMs).toBe(31 * MINUTE - 60_000)
  })

  it('marca la sesión como terminada cuando expiresAt ya pasó', () => {
    const { result, rerender } = renderHook(
      ({ expiresAt }: { expiresAt: string }) => useSessionCountdown(expiresAt),
      { initialProps: { expiresAt: new Date(START + 20 * MINUTE).toISOString() } },
    )

    act(() => {
      vi.setSystemTime(START + 20 * MINUTE)
    })
    rerender({ expiresAt: new Date(START + 10 * MINUTE).toISOString() })

    expect(result.current.remainingMs).toBe(0)
    expect(result.current.expired).toBe(true)
    expect(result.current.warning).toBeNull()
  })
})
