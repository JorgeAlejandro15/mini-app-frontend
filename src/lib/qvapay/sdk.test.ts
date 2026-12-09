// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { QvaPaySDK, QvaPayTheme } from './types'
import { getQvaPay, initialThemeMode, readTheme, watchThemeChanges } from './sdk'

function stubSystemTheme(mode: 'light' | 'dark'): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: mode === 'dark',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

const colors = { bg: '', surface: '', text: '', primary: '' }

function sdk(overrides: Partial<QvaPaySDK> = {}): QvaPaySDK {
  return {
    version: '3.0.0',
    launchParams: { slug: 'qvatools', language: 'es' },
    theme: null,
    ready: vi.fn(async () => null),
    close: vi.fn(async () => null),
    getTheme: vi.fn(async () => ({ mode: 'light', colors })),
    on: vi.fn(),
    off: vi.fn(),
    payments: {
      payInvoice: vi.fn(async () => ({ status: 'paid' as const, transaction_uuid: 't' })),
    },
    openLink: vi.fn(async () => null),
    share: vi.fn(async () => null),
    ...overrides,
  } as QvaPaySDK
}

afterEach(() => {
  delete window.QvaPay
  vi.unstubAllGlobals()
})

describe('getQvaPay', () => {
  it('rechaza un objeto sin ready o sin payments.payInvoice', () => {
    window.QvaPay = {} as QvaPaySDK
    expect(getQvaPay()).toBeUndefined()

    window.QvaPay = { ready: vi.fn() } as unknown as QvaPaySDK
    expect(getQvaPay()).toBeUndefined()
  })

  it('acepta el stub mínimo con ready y payInvoice', () => {
    const minimal = sdk()
    window.QvaPay = minimal

    expect(getQvaPay()).toBe(minimal)
  })
})

describe('tema', () => {
  it('usa el tema del SDK solo si es light o dark', () => {
    stubSystemTheme('light')
    window.QvaPay = sdk({
      theme: { mode: 'dark', colors },
    })
    expect(initialThemeMode()).toBe('dark')

    window.QvaPay = sdk({ theme: { mode: 'neon', colors } as unknown as QvaPayTheme })
    expect(initialThemeMode()).toBe('light')
  })

  it('cae al sistema cuando el tema es null', () => {
    stubSystemTheme('dark')
    window.QvaPay = sdk({ theme: null })

    expect(initialThemeMode()).toBe('dark')
  })

  it('readTheme ignora un modo desconocido', async () => {
    stubSystemTheme('light')
    window.QvaPay = sdk({
      getTheme: vi.fn(async () => ({ mode: 'neon', colors })) as unknown as QvaPaySDK['getTheme'],
    })

    await expect(readTheme()).resolves.toBe('light')
  })

  it('watchThemeChanges ignora payloads con modo desconocido', () => {
    const on = vi.fn()
    window.QvaPay = sdk({ on })
    const callback = vi.fn()

    watchThemeChanges(callback)
    const handler = on.mock.calls[0]?.[1] as (payload: unknown) => void
    handler({ mode: 'neon' })
    handler({ mode: 'dark' })

    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith('dark')
  })
})
