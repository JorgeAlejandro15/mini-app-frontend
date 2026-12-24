import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface HeaderRule {
  source: string
  headers: Array<{ key: string; value: string }>
}

interface VercelConfig {
  rewrites: Array<{ source: string; destination: string }>
  headers?: HeaderRule[]
}

const vercel = JSON.parse(
  readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'),
) as VercelConfig
const pagesHeaders = readFileSync(
  new URL('../../../public/_headers', import.meta.url),
  'utf8',
)

const normalizedPagesHeaders = pagesHeaders.replace(/\r\n/g, '\n')

function cspFromPages(section: string): string {
  const block = normalizedPagesHeaders
    .split(/\n\s*\n/)
    .find((part) => part.split('\n').some((line) => line.trim() === section))
  const line = block
    ?.split(/\r?\n/)
    .find((part) => part.startsWith('  Content-Security-Policy:'))
  if (!line) throw new Error(`CSP no encontrada para ${section}`)
  return line.slice('  Content-Security-Policy:'.length).trim()
}

const rules = vercel.headers ?? []
const rule = (source: string) => rules.find((item) => item.source === source)
const header = (item: HeaderRule | undefined, key: string) =>
  item?.headers.find((entry) => entry.key === key)?.value

const APP_SOURCES = ['/', '/index.html', '/catalogo', '/catalogo/:slug', '/catalogo/:slug/']

describe('vercel.json security headers', () => {
  it('aplica CSP global solo a las rutas de la app y mantiene los rewrites', () => {
    const globalCsp = cspFromPages('/*')
    for (const source of APP_SOURCES) {
      expect(rule(source)).toBeDefined()
      expect(header(rule(source), 'Content-Security-Policy')).toBe(globalCsp)
    }
    expect(vercel.rewrites).toEqual([
      { source: '/catalogo', destination: '/index.html' },
      { source: '/catalogo/:slug', destination: '/index.html' },
      { source: '/catalogo/:slug/', destination: '/index.html' },
    ])
  })

  it('aplica CSP estricta, no-store y DENY solo al visor', () => {
    const viewer = rule('/viewer.html')
    expect(header(viewer, 'Content-Security-Policy')).toBe(
      cspFromPages('/viewer.html'),
    )
    expect(header(viewer, 'X-Frame-Options')).toBe('DENY')
    expect(header(viewer, 'Referrer-Policy')).toBe('no-referrer')
    expect(header(viewer, 'Cache-Control')).toBe('no-store')
    for (const source of APP_SOURCES) {
      expect(header(rule(source), 'X-Frame-Options')).toBeUndefined()
      expect(header(rule(source), 'Content-Security-Policy')).not.toBe(
        cspFromPages('/viewer.html'),
      )
    }
  })

  it('incluye nosniff, Permissions-Policy y caché inmutable de assets', () => {
    expect(header(rule('/(.*)'), 'X-Content-Type-Options')).toBe('nosniff')
    expect(header(rule('/(.*)'), 'Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=()',
    )
    for (const source of APP_SOURCES) {
      expect(header(rule(source), 'Referrer-Policy')).toBe(
        'strict-origin-when-cross-origin',
      )
      expect(header(rule(source), 'Cache-Control')).toBe('no-cache')
    }
    expect(header(rule('/assets/(.*)'), 'Cache-Control')).toContain('immutable')
  })
})
