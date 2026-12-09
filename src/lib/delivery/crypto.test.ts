import { describe, expect, it } from 'vitest'
import type { DeliveryMeta } from './contracts'
import { decryptBytes, encryptBytes } from './crypto'

const META: DeliveryMeta = { name: 'reporte.pdf', type: 'application/pdf' }

describe('cifrado de entregas', () => {
  it('descifra exactamente los mismos bytes que cifró', async () => {
    const plain = new Uint8Array([0, 1, 2, 250, 255, 37, 80, 68, 70])

    const encrypted = await encryptBytes(plain, META)
    const decrypted = await decryptBytes(encrypted.ciphertext, encrypted.key, encrypted.iv, META)

    expect(decrypted).toEqual(plain)
    expect(encrypted.ciphertext).not.toEqual(plain)
  })

  it('usa clave e IV distintos en cada llamada', async () => {
    const plain = new Uint8Array([1, 2, 3])

    const first = await encryptBytes(plain, META)
    const second = await encryptBytes(plain, META)

    expect(first.key).not.toBe(second.key)
    expect(first.iv).not.toBe(second.iv)
  })

  it('rechaza el ciphertext manipulado', async () => {
    const encrypted = await encryptBytes(new Uint8Array([9, 8, 7]), META)
    const tampered = new Uint8Array(encrypted.ciphertext)
    tampered[0] ^= 0xff

    await expect(decryptBytes(tampered, encrypted.key, encrypted.iv, META)).rejects.toThrow()
  })

  it('rechaza metadatos distintos aunque la clave sea correcta', async () => {
    const encrypted = await encryptBytes(new Uint8Array([4, 5, 6]), META)

    await expect(
      decryptBytes(encrypted.ciphertext, encrypted.key, encrypted.iv, {
        name: 'otro.pdf',
        type: 'application/pdf',
      }),
    ).rejects.toThrow()
    await expect(
      decryptBytes(encrypted.ciphertext, encrypted.key, encrypted.iv, {
        name: META.name,
        type: 'application/json',
      }),
    ).rejects.toThrow()
  })
})
