import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import {
  chooseTooltipPlacement,
  clampTooltipLeft,
  DEFAULT_TOOLTIP_HEIGHT,
  type TooltipPlacement,
} from './tooltipPlacement'

type InfoPopoverVariant = 'inline' | 'bar'

interface InfoPopoverProps {
  text: string
  label?: string
  variant?: InfoPopoverVariant
  avoidRect?: () => { top: number; bottom: number } | null
  /** Lado a probar primero; si no cabe, se voltea al contrario. */
  preferredSide?: TooltipPlacement
}

const TOOLTIP_WIDTH = 256

/** Ayuda contextual anclada al icono: abre con clic/toque y cierra con Escape, fuera o re-tap. */
export function InfoPopover({
  text,
  label = 'Ver explicación',
  variant = 'inline',
  avoidRect,
  preferredSide,
}: InfoPopoverProps) {
  const id = useId()
  const containerRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const [placement, setPlacement] = useState<TooltipPlacement>('bottom')
  const [left, setLeft] = useState(8)
  const [caretLeft, setCaretLeft] = useState(8)
  const [top, setTop] = useState(0)
  const [bottom, setBottom] = useState(0)
  const [clampedTop, setClampedTop] = useState<number>()
  const [maxHeight, setMaxHeight] = useState<number>()

  const updatePlacement = useCallback((height?: number) => {
    const buttonRect = buttonRef.current?.getBoundingClientRect()
    const containerRect = containerRef.current?.getBoundingClientRect()
    if (!buttonRect || !containerRect) return
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const tooltipHeight = height ?? tooltipRef.current?.getBoundingClientRect().height ?? DEFAULT_TOOLTIP_HEIGHT
    const chosen = chooseTooltipPlacement({
      buttonTop: buttonRect.top,
      buttonBottom: buttonRect.bottom,
      viewportWidth,
      viewportHeight,
      tooltipHeight,
      avoid: variant === 'inline' ? (avoidRect?.() ?? null) : null,
      preferredSide: variant === 'bar' ? 'top' : preferredSide,
    })
    setPlacement(chosen)
    if (variant !== 'inline') return
    const tooltipWidth = Math.min(TOOLTIP_WIDTH, viewportWidth - 16)
    const clampedLeft = clampTooltipLeft(buttonRect.left, buttonRect.width, tooltipWidth, viewportWidth)
    setLeft(clampedLeft - containerRect.left)
    setCaretLeft(buttonRect.left + buttonRect.width / 2 - clampedLeft)
    setTop(buttonRect.bottom - containerRect.top + 8)
    setBottom(containerRect.bottom - buttonRect.top + 8)

    // Si ningún lado tiene sitio, ancla al borde visible y deja desplazarse dentro de la tarjeta.
    const desiredTop = chosen === 'bottom'
      ? buttonRect.bottom + 8
      : buttonRect.top - 8 - tooltipHeight
    const safeTop = Math.min(
      Math.max(desiredTop, 8),
      Math.max(8, viewportHeight - tooltipHeight - 8),
    )
    setClampedTop(Math.abs(safeTop - desiredTop) > 0.5 ? safeTop - containerRect.top : undefined)
    setMaxHeight(tooltipHeight > viewportHeight - 16 ? viewportHeight - 16 : undefined)
  }, [variant, avoidRect, preferredSide])

  useLayoutEffect(() => {
    if (!open) return
    updatePlacement()
  }, [open, updatePlacement])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: Event) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    const onResize = () => updatePlacement()
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
    }
  }, [open, updatePlacement])

  return (
    <span ref={containerRef} className="relative inline-flex shrink-0 align-middle">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-describedby={open ? id : undefined}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          updatePlacement()
          setOpen(value => !value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false)
            buttonRef.current?.focus()
          }
        }}
        className={`flex shrink-0 items-center justify-center rounded-xl transition-colors ${
          variant === 'bar' ? 'min-h-12 gap-1.5 px-3' : 'size-12'
        } ${open ? 'bg-brand-soft text-brand' : variant === 'bar' ? 'bg-surface-soft text-muted hover:bg-brand-soft hover:text-brand' : 'text-muted hover:bg-brand-soft hover:text-brand'}`}
      >
        {variant === 'bar' ? (
          <span className="whitespace-nowrap text-xs font-medium" aria-hidden="true">{label}</span>
        ) : null}
        <Info size={18} aria-hidden="true" />
      </button>
      {open ? (
        <span
          ref={tooltipRef}
          id={id}
          role="tooltip"
          className={`absolute z-40 max-w-[calc(100vw-1rem)] w-64 rounded-xl border border-line bg-surface p-3 text-left text-xs leading-relaxed font-normal text-ink shadow-lg ${
            variant === 'bar'
              ? placement === 'top' ? 'bottom-full right-0 mb-2' : 'top-full right-0 mt-2'
              : ''
          }`}
          style={
            variant === 'inline'
              ? {
                  left,
                  top: clampedTop ?? (placement === 'bottom' ? top : undefined),
                  bottom: clampedTop === undefined && placement === 'top' ? bottom : undefined,
                  maxHeight,
                  overflowY: maxHeight === undefined ? undefined : 'auto',
                }
              : undefined
          }
        >
          {variant === 'inline' ? (
            <span
              aria-hidden="true"
              className={`absolute size-2 rotate-45 border-line bg-surface ${
                placement === 'bottom' ? '-top-1 border-l border-t' : '-bottom-1 border-b border-r'
              }`}
              style={{ left: caretLeft - 4 }}
            />
          ) : null}
          {text}
        </span>
      ) : null}
    </span>
  )
}
