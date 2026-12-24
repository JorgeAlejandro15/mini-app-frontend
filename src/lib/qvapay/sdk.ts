import type {
  HeaderAction,
  HeaderState,
  MainButtonState,
  QvaPaySDK,
  QvaPayTheme,
  ThemeMode,
} from './types'

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark'
}

function isQvaPaySdk(value: unknown): value is QvaPaySDK {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<QvaPaySDK>
  return (
    typeof candidate.ready === 'function' &&
    typeof candidate.payments?.payInvoice === 'function'
  )
}

/** El SDK se inyecta antes que la página; fuera de QvaPay no existe. */
export function getQvaPay(): QvaPaySDK | undefined {
  if (typeof window === 'undefined') return undefined
  return isQvaPaySdk(window.QvaPay) ? window.QvaPay : undefined
}

export function hasNativeHeader(): boolean {
  return getQvaPay()?.ui?.header !== undefined
}

/**
 * Espera al SDK cuando la página arranca antes que `sdk-sim.js`.
 * Resuelve `undefined` fuera de QvaPay o si agota el tiempo de espera.
 */
export function waitForQvaPay(timeoutMs = 3000): Promise<QvaPaySDK | undefined> {
  const existing = getQvaPay()
  if (existing) return Promise.resolve(existing)
  if (typeof window === 'undefined') return Promise.resolve(undefined)

  return new Promise((resolve) => {
    let settled = false

    const finish = (sdk: QvaPaySDK | undefined) => {
      if (settled) return
      settled = true
      window.removeEventListener('qvapay:ready', onReady)
      clearTimeout(timer)
      resolve(sdk)
    }

    const onReady = () => finish(getQvaPay())
    window.addEventListener('qvapay:ready', onReady, { once: true })
    const timer = setTimeout(() => finish(undefined), timeoutMs)
  })
}

/** Avisa a QvaPay de que nuestra interfaz ya puede pintarse. */
export async function notifyReady(): Promise<void> {
  try {
    await getQvaPay()?.ready()
  } catch {
    // En versiones antiguas el loader se retira solo al cargar la página.
  }
}

function systemMode(): ThemeMode {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Tema inicial sin esperar a `getTheme()`: solo acepta los modos conocidos. */
export function initialThemeMode(): ThemeMode {
  const mode = getQvaPay()?.theme?.mode
  return isThemeMode(mode) ? mode : systemMode()
}

/** Tema de QvaPay con fallback al sistema. */
export async function readTheme(): Promise<ThemeMode> {
  const sdk = getQvaPay()
  if (sdk) {
    try {
      const theme = await sdk.getTheme()
      const mode = theme?.mode
      if (isThemeMode(mode)) return mode
    } catch {
      // getTheme puede no existir en versiones antiguas.
    }
  }
  return systemMode()
}

/** Suscripción al cambio de tema dentro de la miniApp. Devuelve el unsubscribe. */
export function watchThemeChanges(callback: (mode: ThemeMode) => void): () => void {
  const sdk = getQvaPay()
  if (!sdk?.on) return () => {}

  const handler = (payload: unknown) => {
    const mode = (payload as Partial<QvaPayTheme> | null)?.mode
    if (isThemeMode(mode)) callback(mode)
  }
  sdk.on('themeChanged', handler)
  return () => sdk.off?.('themeChanged', handler)
}

/** Vigila el tema del sistema para el modo navegador. */
export function watchSystemTheme(callback: (mode: ThemeMode) => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const handler = (event: MediaQueryListEvent) => callback(event.matches ? 'dark' : 'light')
  query.addEventListener('change', handler)
  return () => query.removeEventListener('change', handler)
}

/** Tiñe la barra nativa y el fondo del host con los colores de QvaTools. */
export async function applyNativeChrome(mode: ThemeMode): Promise<void> {
  const sdk = getQvaPay()
  if (!sdk?.ui?.colors) return

  try {
    await sdk.ui.colors.set({
      header: mode === 'dark' ? '#101A2C' : '#1F47E0',
      background: mode === 'dark' ? '#0B1220' : '#F4F7FC',
    })
  } catch {
    // ui.colors existe desde QvaPay 3.7.1; en versiones anteriores se ignora.
  }
}

/** Estado del botón principal nativo; devuelve false si el SDK no lo soporta o falla. */
export async function setNativeMainButton(
  state: MainButtonState | null,
): Promise<boolean> {
  const button = getQvaPay()?.ui?.mainButton
  if (!button) return false
  try {
    await button.set(state ?? { visible: false })
    return true
  } catch {
    return false
  }
}

/** Estado de la cabecera nativa; devuelve false si el SDK no lo soporta o falla. */
export async function setNativeHeaderState(
  state: HeaderState,
): Promise<boolean> {
  const header = getQvaPay()?.ui?.header
  if (!header) return false
  try {
    await header.set(state)
    return true
  } catch {
    return false
  }
}

/** Subtítulo de la barra nativa; una línea, máximo 48 caracteres. */
export async function setNativeSubtitle(subtitle: string | null): Promise<void> {
  await setNativeHeaderState({ subtitle: subtitle?.slice(0, 48) ?? null })
}

/** Acciones de la cabecera nativa; normaliza una lista vacía a null. */
export async function setNativeHeaderActions(
  actions: HeaderAction[] | null,
): Promise<boolean> {
  return setNativeHeaderState({ actions: actions?.length ? actions : null })
}

/** Suscribe acciones de la cabecera nativa y devuelve el unsubscribe. */
export function watchNativeHeaderActions(
  handler: (id: string) => void,
): () => void {
  const sdk = getQvaPay()
  if (!sdk?.on) return () => {}
  const listener = (payload: unknown) => {
    const id = (payload as Partial<HeaderAction> | null)?.id
    if (typeof id === 'string') handler(id)
  }
  sdk.on('headerAction', listener)
  return () => sdk.off?.('headerAction', listener)
}

/** Abre enlaces HTTPS con el navegador nativo cuando estamos dentro de QvaPay. */
export async function openExternalLink(url: string): Promise<void> {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('Solo se pueden abrir enlaces HTTPS.')
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Solo se pueden abrir enlaces HTTPS.')
  }

  const sdk = getQvaPay()
  if (sdk) {
    await sdk.openLink(url)
    return
  }
  if (!window.open(url, '_blank', 'noopener,noreferrer')) {
    throw new Error('No se pudo abrir el enlace.')
  }
}
