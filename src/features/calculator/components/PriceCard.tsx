import { useEffect, useRef, useState } from 'react'
import { InfoPopover } from '../../../components/ui/InfoPopover'
import { formatAmount, formatMoney, formatMoneyWithCode } from '../../../lib/money/format'
import type { BaseItemCalculation, RoundingMode } from '../types'

interface Props {
  calculation: BaseItemCalculation | undefined
  rounding: RoundingMode
  noun: 'producto' | 'proyecto'
  onRoundingChange: (mode: RoundingMode) => void
  extraRows?: Array<{ label: string; value: string }>
  showEffectiveRate?: boolean
}

const ROUNDING_OPTIONS: Array<{ value: RoundingMode; label: string }> = [
  { value: 'none', label: 'Sin redondeo' },
  { value: 'down', label: 'Hacia abajo' },
  { value: 'up', label: 'Hacia arriba' },
]

function Row({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-sm">
      <span className={emphasis ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
      <span className={`tabular ${emphasis ? 'font-semibold text-ink' : 'text-ink'}`}>{value}</span>
    </div>
  )
}

export function PriceCard({ calculation, rounding, noun, onRoundingChange, extraRows = [], showEffectiveRate = false }: Props) {
  const priceText = calculation ? formatMoneyWithCode(calculation.salePrice, calculation.currency) : ''
  const [announcedPrice, setAnnouncedPrice] = useState(priceText)
  const roundingRef = useRef<HTMLDivElement>(null)
  const avoidRounding = () => {
    const rect = roundingRef.current?.getBoundingClientRect()
    return rect ? { top: rect.top, bottom: rect.bottom } : null
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setAnnouncedPrice(priceText), 500)
    return () => window.clearTimeout(timer)
  }, [priceText])

  if (!calculation) {
    return (
      <section className="rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm text-muted">Completa los datos para ver el precio.</p>
      </section>
    )
  }

  const money = (value: typeof calculation.salePrice) => formatMoney(value, calculation.currency)
  const belowCost = calculation.belowCost
  const finalPrice = rounding !== 'none'
  const priceLabel = noun === 'proyecto'
    ? (finalPrice ? 'Precio del servicio final' : 'Precio del servicio recomendado')
    : (finalPrice ? 'Precio de venta final' : 'Precio de venta recomendado')

  return (
    <section
      className={`rounded-2xl border p-4 ${belowCost ? 'border-danger bg-danger-soft' : 'border-positive/30 bg-positive-soft'}`}
    >
      <p className={`text-xs font-semibold uppercase tracking-wide ${belowCost ? 'text-danger' : 'text-positive-ink'}`}>
        {priceLabel}
      </p>
      <p aria-live="polite" aria-atomic="true" className="tabular mt-1 text-3xl font-bold text-ink">
        {announcedPrice}
      </p>
      <p className="mt-1 text-xs text-muted">por {noun}</p>
      {rounding !== 'none' && !calculation.suggestedSalePrice.equals(calculation.salePrice) ? (
        <p className="mt-1 text-xs text-muted">
          Redondeado desde {formatMoneyWithCode(calculation.suggestedSalePrice, calculation.currency)}
        </p>
      ) : null}
      {belowCost ? (
        <p className="mt-2 text-sm font-semibold text-danger">Estás vendiendo por debajo del coste</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1 text-muted">
          Margen real {formatAmount(calculation.marginPercent, 1)} %
          <InfoPopover text="Porcentaje del precio de venta que es beneficio. No es lo mismo que markup." label="Explicar margen" avoidRect={avoidRounding} />
        </span>
        <span className="flex items-center gap-1 text-muted">
          Markup real {formatAmount(calculation.markupPercent, 1)} %
          <InfoPopover text="Porcentaje del coste que se añade como beneficio." label="Explicar markup" avoidRect={avoidRounding} />
        </span>
      </div>

      <div ref={roundingRef} role="group" aria-label="Redondeo" className="mt-3 grid grid-cols-3 gap-2">
        {ROUNDING_OPTIONS.map(option => (
          <button
            key={option.value}
            type="button"
            aria-pressed={rounding === option.value}
            onClick={() => onRoundingChange(option.value)}
            className={`min-h-12 rounded-xl border text-xs font-medium ${
              rounding === option.value
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-line bg-surface text-muted'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-4 divide-y divide-line">
        <Row label="Coste total unitario" value={money(calculation.totalUnitCost)} />
        <Row label="Precio de equilibrio" value={money(calculation.breakEvenPrice)} />
        {extraRows.map(row => <Row key={row.label} label={row.label} value={row.value} />)}
        {showEffectiveRate || calculation.effectiveHourlyRate.gt(0) ? (
          <Row label="Tarifa efectiva por hora" value={`${money(calculation.effectiveHourlyRate)}/h`} />
        ) : null}
        <Row label="Beneficio unitario" value={money(calculation.unitProfit)} />
        <Row label="Beneficio total" value={money(calculation.totalProfit)} emphasis />
        <Row
          label={noun === 'proyecto' ? 'Equivalente en USD (por proyecto)' : 'Equivalente en USD (por unidad)'}
          value={formatMoney(calculation.salePriceUsd, 'USD')}
        />
      </div>
    </section>
  )
}
