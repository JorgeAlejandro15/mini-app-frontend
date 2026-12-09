import { describe, expect, it } from 'vitest'
import { nextDownloadRequestId } from './download'

describe('nextDownloadRequestId', () => {
  it('reutiliza el requestId de una descarga que falló a mitad', () => {
    expect(
      nextDownloadRequestId('req-1', () => 'req-2'),
    ).toEqual({ requestId: 'req-1', reused: true })
  })

  it('genera uno nuevo solo cuando no hay intento previo', () => {
    expect(
      nextDownloadRequestId(null, () => 'req-nuevo'),
    ).toEqual({ requestId: 'req-nuevo', reused: false })
  })
})
