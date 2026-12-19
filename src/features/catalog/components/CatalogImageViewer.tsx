import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { isCatalogImage } from '../lib/image'
import type { CatalogProduct } from '../types'

interface CatalogImageViewerProps {
  product: CatalogProduct | null
  onClose: () => void
}

export function CatalogImageViewer({ product, onClose }: CatalogImageViewerProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const titleId = useId()
  const open = product !== null && isCatalogImage(product.image)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const background = document.getElementById('root')
    background?.setAttribute('inert', '')
    const focusables = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    )
    focusables()[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      background?.removeAttribute('inert')
      previous?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!product || !open) return null

  const safePadding = {
    paddingTop: 'max(1rem, env(safe-area-inset-top))',
    paddingRight: 'max(1rem, env(safe-area-inset-right))',
    paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
    paddingLeft: 'max(1rem, env(safe-area-inset-left))',
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      style={safePadding}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-full min-h-0 w-full max-w-3xl flex-col items-center gap-3 overflow-y-auto rounded-card border border-line bg-surface p-4"
      >
        <div className="flex w-full shrink-0 items-center justify-between gap-3">
          <h2 id={titleId} className="text-base font-bold text-ink">
            Imagen de {product.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex size-12 items-center justify-center rounded-xl text-muted hover:bg-brand-soft"
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <img
          src={product.image}
          alt=""
          decoding="async"
          className="min-h-0 w-auto max-w-full flex-1 object-contain"
        />
      </div>
    </div>,
    document.body,
  )
}
