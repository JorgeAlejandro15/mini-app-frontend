export type CurrencyCode = 'CUP' | 'USD' | 'EUR' | 'MXN' | 'COP' | 'ARS' | 'DOP' | 'GTQ'

export interface CurrencyOption {
  code: CurrencyCode
  label: string
  symbol: string
}

export const CURRENCIES: readonly CurrencyOption[] = [
  { code: 'CUP', label: 'CUP · peso cubano', symbol: '$' },
  { code: 'USD', label: 'USD · dólar', symbol: '$' },
  { code: 'EUR', label: 'EUR · euro', symbol: '€' },
  { code: 'MXN', label: 'MXN · peso mexicano', symbol: '$' },
  { code: 'COP', label: 'COP · peso colombiano', symbol: '$' },
  { code: 'ARS', label: 'ARS · peso argentino', symbol: '$' },
  { code: 'DOP', label: 'DOP · peso dominicano', symbol: 'RD$' },
  { code: 'GTQ', label: 'GTQ · quetzal', symbol: 'Q' },
]

const SYMBOLS = new Map<CurrencyCode, string>(
  CURRENCIES.map((currency) => [currency.code, currency.symbol]),
)

export function currencySymbol(code: CurrencyCode): string {
  return SYMBOLS.get(code) ?? code
}

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCIES.some((currency) => currency.code === value)
}
