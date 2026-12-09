import { Plus } from 'lucide-react'
import { Button } from '../../../components/ui/Button'

interface Props {
  title: string
  label: string
  onAdd: () => void
}

export function EmptyState({ title, label, onAdd }: Props) {
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-6 text-center">
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-muted">Empieza con un ítem y añade hasta 20.</p>
      <Button onClick={onAdd} data-empty-add="true">
        <Plus size={18} aria-hidden="true" />
        {label}
      </Button>
    </section>
  )
}
