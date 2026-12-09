export type ThemeMode = 'light' | 'dark'

export interface QvaPayTheme {
  mode: ThemeMode
  colors: {
    bg: string
    surface: string
    text: string
    primary: string
  }
}

export interface QvaPayError {
  code: string
  message: string
}

export interface MainButtonState {
  text?: string
  visible?: boolean
  loading?: boolean
  enabled?: boolean
}

export interface HeaderAction {
  id: string
  icon: string
  label: string
  badge?: number
}

export interface HeaderState {
  subtitle?: string | null
  actions?: HeaderAction[] | null
}

export interface QvaPaySDK {
  version: string
  launchParams: { slug: string; language: string }
  theme: QvaPayTheme | null
  ready(): Promise<null>
  close(): Promise<null>
  getTheme(): Promise<QvaPayTheme>
  on(event: string, callback: (payload: unknown) => void): void
  off(event: string, callback: (payload: unknown) => void): void
  payments: {
    payInvoice(invoiceUuid: string): Promise<{ status: 'paid'; transaction_uuid: string }>
  }
  ui?: {
    header?: { set(state: HeaderState): Promise<null> }
    colors?: {
      set(state: { header: string | null; background?: string | null }): Promise<null>
    }
    mainButton?: { set(state: MainButtonState): Promise<null> }
    backButton?: { set(state: { visible: boolean }): Promise<null> }
    haptic?(type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'): Promise<null>
    toast?(message: string, options?: { type?: 'info' | 'success' | 'error' }): Promise<null>
  }
  openLink(url: string): Promise<null>
  share(options?: { text?: string }): Promise<null>
}

declare global {
  interface Window {
    QvaPay?: QvaPaySDK
  }
}
