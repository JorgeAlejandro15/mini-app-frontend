import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

interface DisclosureProps {
  title: string
  open: boolean
  onToggle: (open: boolean) => void
  children: ReactNode
}

/** Agrupa campos secundarios sin sacarlos de la pantalla ni perderlos al plegar. */
export function Disclosure({ title, open, onToggle, children }: DisclosureProps) {
  return (
    <details
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
      className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-muted [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          size={16}
          strokeWidth={2}
          aria-hidden="true"
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </summary>
      <div className="flex flex-col gap-3 pt-3">{children}</div>
    </details>
  )
}
