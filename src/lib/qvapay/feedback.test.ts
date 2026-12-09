import { describe, expect, it, vi } from 'vitest'
import { celebratePurchase, shouldCelebrate, showNativeToast } from './feedback'
import type { QvaPaySDK } from './types'

function fakeSdk(overrides: Record<string, unknown> = {}): QvaPaySDK {
  return {
    ui: {
      toast: vi.fn(async () => null),
      haptic: vi.fn(async () => null),
      ...overrides,
    },
  } as unknown as QvaPaySDK
}

describe('showNativeToast', () => {
  it('llama a ui.toast con el tipo y recorta a 120 caracteres', async () => {
    const sdk = fakeSdk()

    await showNativeToast(sdk, 'x'.repeat(130), 'error')

    expect(sdk.ui?.toast).toHaveBeenCalledWith('x'.repeat(120), { type: 'error' })
  })

  it('no hace nada si no hay SDK o no hay toast', async () => {
    await expect(showNativeToast(undefined, 'Hola', 'info')).resolves.toBeUndefined()
    await expect(
      showNativeToast({ ui: {} } as unknown as QvaPaySDK, 'Hola', 'info'),
    ).resolves.toBeUndefined()
  })

  it('no lanza si toast rechaza', async () => {
    const sdk = fakeSdk({ toast: vi.fn(async () => { throw new Error('INVALID_PARAMS') }) })

    await expect(showNativeToast(sdk, 'Hola', 'success')).resolves.toBeUndefined()
  })
})

describe('shouldCelebrate', () => {
  it('solo celebra el éxito verificado', () => {
    expect(shouldCelebrate('success')).toBe(true)
    for (const kind of ['error', 'pending', 'cancelled'] as const) {
      expect(shouldCelebrate(kind)).toBe(false)
    }
  })
})

describe('celebratePurchase', () => {
  it('avisa con toast de éxito y haptic', async () => {
    const sdk = fakeSdk()

    await celebratePurchase(sdk)

    expect(sdk.ui?.toast).toHaveBeenCalledWith('Pago confirmado. Ya puedes continuar.', {
      type: 'success',
    })
    expect(sdk.ui?.haptic).toHaveBeenCalledWith('success')
  })

  it('funciona sin haptic y sigue avisando con toast', async () => {
    const sdk = fakeSdk({ haptic: undefined })

    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
    expect(sdk.ui?.toast).toHaveBeenCalledWith('Pago confirmado. Ya puedes continuar.', {
      type: 'success',
    })
  })
})

describe('detección de características agresiva', () => {
  it('showNativeToast no lanza si ui tiene un getter que falla', async () => {
    const sdk = {
      get ui(): never {
        throw new Error('boom')
      },
    } as unknown as QvaPaySDK

    await expect(showNativeToast(sdk, 'Hola', 'error')).resolves.toBeUndefined()
  })

  it('celebratePurchase no lanza si ui tiene un getter que falla', async () => {
    const sdk = {
      get ui(): never {
        throw new Error('boom')
      },
    } as unknown as QvaPaySDK

    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
  })

  it('celebratePurchase no lanza si haptic tiene un getter que falla y sigue avisando', async () => {
    const sdk = {
      ui: {
        toast: vi.fn(async () => null),
        get haptic(): never {
          throw new Error('boom')
        },
      },
    } as unknown as QvaPaySDK

    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
    expect(sdk.ui?.toast).toHaveBeenCalledWith('Pago confirmado. Ya puedes continuar.', {
      type: 'success',
    })
  })

  it('traga un throw síncrono de toast', async () => {
    const sdk = fakeSdk({
      toast: vi.fn(() => {
        throw new Error('boom')
      }),
    })

    await expect(showNativeToast(sdk, 'Hola', 'error')).resolves.toBeUndefined()
  })

  it('traga un rechazo de haptic y mantiene el toast', async () => {
    const sdk = fakeSdk({
      haptic: vi.fn(async () => {
        throw new Error('boom')
      }),
    })

    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
    expect(sdk.ui?.toast).toHaveBeenCalledWith('Pago confirmado. Ya puedes continuar.', {
      type: 'success',
    })
  })

  it('no hace nada si ui es null', async () => {
    const sdk = { ui: null } as unknown as QvaPaySDK

    await expect(showNativeToast(sdk, 'Hola', 'info')).resolves.toBeUndefined()
    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
  })

  it('no hace nada si toast o haptic no son funciones', async () => {
    const sdk = fakeSdk({ toast: 'no soy función', haptic: 42 })

    await expect(showNativeToast(sdk, 'Hola', 'info')).resolves.toBeUndefined()
    await expect(celebratePurchase(sdk)).resolves.toBeUndefined()
  })

  it('celebratePurchase sin argumento no lanza fuera de QvaPay', async () => {
    await expect(celebratePurchase()).resolves.toBeUndefined()
  })
})
