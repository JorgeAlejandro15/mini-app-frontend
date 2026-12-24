// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { QvaPaySDK, QvaPayTheme } from './types'
import {
  getQvaPay,
  initialThemeMode,
  openExternalLink,
  readTheme,
  setNativeHeaderActions,
  setNativeMainButton,
  setNativeSubtitle,
  watchNativeHeaderActions,
  watchThemeChanges,
} from './sdk'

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

describe('UI nativa y enlaces externos', () => {
  it('setNativeMainButton llama a ui.mainButton.set y devuelve true', async () => {
    const set = vi.fn(async () => null)
    window.QvaPay = sdk({ ui: { mainButton: { set } } })

    await expect(
      setNativeMainButton({ text: 'Pagar', visible: true, enabled: true }),
    ).resolves.toBe(true)
    expect(set).toHaveBeenCalledWith({ text: 'Pagar', visible: true, enabled: true })
  })

  it('setNativeMainButton oculta con visible false y no falla en SDK antiguos', async () => {
    const set = vi.fn(async () => null)
    window.QvaPay = sdk({ ui: { mainButton: { set } } })
    await expect(setNativeMainButton(null)).resolves.toBe(true)
    expect(set).toHaveBeenCalledWith({ visible: false })

    window.QvaPay = sdk({ ui: {} })
    await expect(setNativeMainButton(null)).resolves.toBe(false)

    window.QvaPay = sdk({ ui: { mainButton: { set: vi.fn(async () => { throw new Error('old') }) } } })
    await expect(setNativeMainButton(null)).resolves.toBe(false)
  })

  it('setNativeHeaderActions y watchNativeHeaderActions delegan en ui.header y headerAction', async () => {
    const headerSet = vi.fn(async () => null)
    const on = vi.fn()
    const off = vi.fn()
    window.QvaPay = sdk({ on, off, ui: { header: { set: headerSet } } })
    const handler = vi.fn()

    await expect(
      setNativeHeaderActions([{ id: 'help', icon: 'info', label: 'Ayuda' }]),
    ).resolves.toBe(true)
    expect(headerSet).toHaveBeenCalledWith({
      actions: [{ id: 'help', icon: 'info', label: 'Ayuda' }],
    })
    await expect(setNativeHeaderActions([])).resolves.toBe(true)
    expect(headerSet).toHaveBeenLastCalledWith({ actions: null })

    const unsubscribe = watchNativeHeaderActions(handler)
    const listener = on.mock.calls.find(([event]) => event === 'headerAction')?.[1] as
      | ((payload: unknown) => void)
      | undefined
    expect(listener).toBeDefined()
    listener?.({ id: 'help' })
    listener?.({ id: 123 })
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('help')

    unsubscribe()
    expect(off).toHaveBeenCalledWith('headerAction', listener)
  })

  it('setNativeSubtitle delega en el wrapper de cabecera', async () => {
    const headerSet = vi.fn(async () => null)
    window.QvaPay = sdk({ ui: { header: { set: headerSet } } })

    await setNativeSubtitle('x'.repeat(60))

    expect(headerSet).toHaveBeenCalledWith({ subtitle: 'x'.repeat(48) })
  })

  it('openExternalLink rechaza esquemas no HTTPS y no llama al SDK', async () => {
    const openLink = vi.fn(async () => null)
    const open = vi.fn()
    window.QvaPay = sdk({ openLink })
    vi.stubGlobal('open', open)

    await expect(openExternalLink('javascript:alert(1)')).rejects.toThrow(/HTTPS/)
    expect(openLink).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
  })

  it('openExternalLink propaga el fallo de sdk.openLink sin usar window.open', async () => {
    const openLink = vi.fn(async () => { throw new Error('blocked') })
    const open = vi.fn()
    window.QvaPay = sdk({ openLink })
    vi.stubGlobal('open', open)

    await expect(openExternalLink('https://wa.me/5350000000')).rejects.toThrow('blocked')
    expect(open).not.toHaveBeenCalled()
  })

  it('openExternalLink falla si el navegador bloquea la ventana emergente', async () => {
    vi.stubGlobal('open', vi.fn(() => null))

    await expect(openExternalLink('https://wa.me/5350000000')).rejects.toThrow(
      /No se pudo abrir/,
    )
  })

  it('openExternalLink abre HTTPS en el navegador cuando no hay SDK', async () => {
    const open = vi.fn(() => ({}))
    vi.stubGlobal('open', open)

    await openExternalLink('https://www.qvapay.com')

    expect(open).toHaveBeenCalledWith(
      'https://www.qvapay.com',
      '_blank',
      'noopener,noreferrer',
    )
  })
})
