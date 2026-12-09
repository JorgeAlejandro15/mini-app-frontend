import { formatMoney } from '../../../../../lib/money/format'
import { PriceCard } from '../../../components/PriceCard'
import type { BaseItemCalculation, ProductionItemCalculation, RoundingMode } from '../../../types'

interface Props {
  calculation: BaseItemCalculation | undefined
  rounding: RoundingMode
  onRoundingChange: (mode: RoundingMode) => void
}

export function ProductionResults({ calculation, rounding, onRoundingChange }: Props) {
  if (!calculation) return null
  const item = calculation as ProductionItemCalculation
  const money = (value: typeof calculation.salePrice) => formatMoney(value, calculation.currency)
  const extraRows = [
    { label: 'Materiales', value: money(item.materialsCost ?? calculation.directCost) },
    { label: 'Costes adicionales', value: money(item.additionalCosts ?? calculation.directCost) },
    { label: 'Mano de obra', value: money(calculation.laborCost) },
    { label: 'Gastos operativos', value: money(calculation.operatingCost) },
    { label: 'Gastos porcentuales', value: money(calculation.expensesAmount) },
  ]
  return (
    <PriceCard
      calculation={calculation}
      rounding={rounding}
      noun="producto"
      onRoundingChange={onRoundingChange}
      extraRows={extraRows}
      showEffectiveRate
    />
  )
}
