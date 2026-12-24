import { InfoPopover } from '../../../components/ui/InfoPopover'

interface Props {
  price?: string | null
  minutes?: number
}

export function SessionInfo({ price, minutes = 30 }: Props) {
  const prefix = price ? `Pago único de ${price}` : 'Pago único'
  return (
    <InfoPopover
      variant="bar"
      label="Qué incluye"
      text={`${prefix}: tres modalidades e informes descargables durante los ${minutes} min. Resultados gratis.`}
    />
  )
}
