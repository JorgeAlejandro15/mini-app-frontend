import { formatMoney } from '../../../../../lib/money/format'
import { PriceCard } from '../../../components/PriceCard'
import type { BaseItemCalculation, RoundingMode, ServiceItemCalculation } from '../../../types'

interface Props {
  calculation: BaseItemCalculation | undefined
  rounding: RoundingMode
  onRoundingChange: (mode: RoundingMode) => void
}

export function ServiceResults({ calculation, rounding, onRoundingChange }: Props) {
  if (!calculation) return null
  const item = calculation as ServiceItemCalculation
  const money = (value: typeof calculation.salePrice) => formatMoney(value, calculation.currency)
  const extraRows = [
    { label: 'Mano de obra', value: money(calculation.laborCost) },
    { label: 'Costes directos', value: money(item.directCosts ?? calculation.directCost) },
    { label: 'Gastos operativos', value: money(calculation.operatingCost) },
    { label: 'Gastos porcentuales', value: money(calculation.expensesAmount) },
  ]
  return (
    <PriceCard
      calculation={calculation}
      rounding={rounding}
      noun="proyecto"
      onRoundingChange={onRoundingChange}
      extraRows={extraRows}
      showEffectiveRate
    />
  )
}
