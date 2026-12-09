import { Undo2 } from 'lucide-react'

interface Props {
  label: string
  onUndo: () => void
}

export function UndoToast({ label, onUndo }: Props) {
  return (
    <p className="flex justify-end">
      <button
        type="button"
        onClick={onUndo}
        aria-label={`${label} · Deshacer`}
        className="flex min-h-12 items-center gap-1 px-2 font-semibold text-brand"
      >
        <Undo2 size={16} aria-hidden="true" />
        Deshacer
      </button>
    </p>
  )
}
