import type { CalculatorMode } from './types'

export const MODES: Array<{ value: CalculatorMode; label: string; description: string }> = [
  {
    value: 'commerce',
    label: 'Comercio',
    description: 'Compra y reventa: calcula el precio de lo que compras para revender.',
  },
  {
    value: 'production',
    label: 'Producción',
    description: 'Elaboración propia: suma materiales, tu tiempo y los gastos.',
  },
  {
    value: 'services',
    label: 'Servicios',
    description: 'Trabajo profesional: cobra por horas o por proyecto con costes reales.',
  },
]
