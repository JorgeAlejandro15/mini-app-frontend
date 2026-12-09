// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')

describe('view-enter', () => {
  it('no retiene un transform que sirva de containing block para position: fixed', () => {
    const rule = css.match(/\.view-enter\s*\{[^}]*\}/)?.[0] ?? ''
    expect(rule).not.toMatch(/animation:[^;]*both/)
  })
})
