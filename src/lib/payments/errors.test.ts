import { describe, expect, it } from 'vitest'
import { isDefinitivePermissionError } from './errors'

describe('isDefinitivePermissionError', () => {
  it('clasifica como definitivos solo los errores de permiso irrecuperables', () => {
    for (const code of [
      'PERMISSION_INVALID',
      'PERMISSION_EXPIRED',
      'PERMISSION_ALREADY_USED',
      'PERMISSION_REQUIRED',
    ]) {
      expect(isDefinitivePermissionError({ code })).toBe(true)
    }
    for (const error of [
      { code: 'GRANT_EXHAUSTED' },
      { code: 'NETWORK' },
      { code: 'SERVICE_UNAVAILABLE' },
      { code: 'REQUEST_IN_PROGRESS' },
      { code: 'OTRO' },
      null,
    ]) {
      expect(isDefinitivePermissionError(error)).toBe(false)
    }
  })
})
