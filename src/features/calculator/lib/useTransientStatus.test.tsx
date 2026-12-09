// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTransientStatus } from './useTransientStatus'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('useTransientStatus', () => {
  it('limpia el mensaje cuando termina el tiempo', () => {
    const { result } = renderHook(() => useTransientStatus())
    act(() => result.current.show('Servicio eliminado.'))
    expect(result.current.status).toBe('Servicio eliminado.')
    act(() => vi.advanceTimersByTime(5000))
    expect(result.current.status).toBeUndefined()
  })

  it('un mensaje nuevo reinicia el temporizador', () => {
    const { result } = renderHook(() => useTransientStatus())
    act(() => result.current.show('Uno.'))
    act(() => vi.advanceTimersByTime(3000))
    act(() => result.current.show('Dos.'))
    act(() => vi.advanceTimersByTime(3000))
    expect(result.current.status).toBe('Dos.')
    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.status).toBeUndefined()
  })

  it('una segunda eliminación reinicia el periodo de deshacer', () => {
    const { result } = renderHook(() => useTransientStatus())
    act(() => result.current.show('Deshacer'))
    act(() => vi.advanceTimersByTime(2000))
    act(() => result.current.show('Deshacer'))
    act(() => vi.advanceTimersByTime(3000))
    expect(result.current.status).toBe('Deshacer')
    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.status).toBeUndefined()
  })

  it('permite limpiar al deshacer', () => {
    const { result } = renderHook(() => useTransientStatus())
    act(() => result.current.show('Servicio eliminado.'))
    act(() => result.current.clear())
    expect(result.current.status).toBeUndefined()
  })
})
