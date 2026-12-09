import { describe, expect, it } from 'vitest'
import { parseViewerHash } from './parse'

const VALID = {
  id: 'a'.repeat(22),
  token: 'b'.repeat(43),
  key: 'c'.repeat(43),
  iv: 'd'.repeat(16),
  name: 'reporte.pdf',
  type: 'application/pdf',
}

const hashFor = (values: Record<string, string | undefined>): string => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) params.set(key, value)
  }
  return `#${params.toString()}`
}

describe('parseViewerHash', () => {
  it('lee un fragmento válido con todos los campos', () => {
    expect(parseViewerHash(hashFor({ i: VALID.id, t: VALID.token, k: VALID.key, v: VALID.iv, n: VALID.name, m: VALID.type }))).toEqual(VALID)
  })

  it('rechaza el fragmento si falta cualquier campo obligatorio', () => {
    for (const missing of ['i', 't', 'k', 'v', 'n', 'm'] as const) {
      expect(parseViewerHash(hashFor({ ...{ i: VALID.id, t: VALID.token, k: VALID.key, v: VALID.iv, n: VALID.name, m: VALID.type }, [missing]: undefined }))).toBeNull()
    }
  })

  it('rechaza tipos que el navegador podría ejecutar', () => {
    expect(
      parseViewerHash(hashFor({ i: VALID.id, t: VALID.token, k: VALID.key, v: VALID.iv, n: VALID.name, m: 'text/html' })),
    ).toBeNull()
  })

  it('sanea el nombre para que no pueda escapar de la carpeta de descargas', () => {
    const payload = parseViewerHash(
      hashFor({ i: VALID.id, t: VALID.token, k: VALID.key, v: VALID.iv, n: '../../etc/pasa\0swd.pdf', m: VALID.type }),
    )

    expect(payload?.name).toBe('pasa-swd.pdf')
    expect(payload?.name).not.toContain('/')
    expect(payload?.name).not.toContain('\\')
  })

  it('recorta nombres larguísimos', () => {
    const payload = parseViewerHash(
      hashFor({ i: VALID.id, t: VALID.token, k: VALID.key, v: VALID.iv, n: `${'x'.repeat(200)}.pdf`, m: VALID.type }),
    )

    expect(payload?.name).toBe(`${'x'.repeat(116)}.pdf`)
  })

  it('exige un identificador y un token con la longitud esperada', () => {
    expect(
      parseViewerHash(hashFor({ i: 'corto', t: VALID.token, k: VALID.key, v: VALID.iv, n: VALID.name, m: VALID.type })),
    ).toBeNull()
    expect(
      parseViewerHash(hashFor({ i: VALID.id, t: 'corto', k: VALID.key, v: VALID.iv, n: VALID.name, m: VALID.type })),
    ).toBeNull()
  })
})
