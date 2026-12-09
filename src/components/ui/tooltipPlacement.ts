export type TooltipPlacement = 'top' | 'bottom'

export const DEFAULT_TOOLTIP_HEIGHT = 120
const GAP = 12

interface AvoidRect {
  top: number
  bottom: number
}

interface ChoosePlacementInput {
  buttonTop: number
  buttonBottom: number
  viewportWidth: number
  viewportHeight: number
  tooltipHeight: number
  avoid?: AvoidRect | null
  preferredSide?: TooltipPlacement
}

const SIDE_GAP = 8

function blocked(top: number, bottom: number, avoid?: AvoidRect | null) {
  return Boolean(avoid && top < avoid.bottom && bottom > avoid.top)
}

/** Elige el lado libre: evita solapar los controles vecinos y respeta el lado preferido. */
export function chooseTooltipPlacement({
  buttonTop,
  buttonBottom,
  viewportHeight,
  tooltipHeight,
  avoid,
  preferredSide,
}: ChoosePlacementInput): TooltipPlacement {
  const bottomTop = buttonBottom + SIDE_GAP
  const topBottom = buttonTop - SIDE_GAP
  const bottomBlocked = bottomTop + tooltipHeight > viewportHeight - 8 || blocked(bottomTop, bottomTop + tooltipHeight, avoid)
  const topBlocked = topBottom - tooltipHeight < 8 || blocked(topBottom - tooltipHeight, topBottom, avoid)

  if (preferredSide === 'top' && !topBlocked) return 'top'
  if (preferredSide === 'bottom' && !bottomBlocked) return 'bottom'
  if (bottomBlocked && !topBlocked) return 'top'
  if (topBlocked && !bottomBlocked) return 'bottom'
  return preferTooltipPlacement(buttonBottom, viewportHeight, tooltipHeight)
}

/** Mantiene el tooltip dentro del viewport horizontal con un margen. */
export function clampTooltipLeft(
  buttonLeft: number,
  buttonWidth: number,
  tooltipWidth: number,
  viewportWidth: number,
  margin = 8,
): number {
  const centered = buttonLeft + buttonWidth / 2 - tooltipWidth / 2
  const maxLeft = viewportWidth - tooltipWidth - margin
  if (maxLeft < margin) return margin
  return Math.min(Math.max(centered, margin), maxLeft)
}

/** Elige el lado con espacio suficiente para que el tooltip no salga del viewport. */
export function preferTooltipPlacement(
  buttonBottom: number,
  viewportHeight: number,
  tooltipHeight = DEFAULT_TOOLTIP_HEIGHT,
): TooltipPlacement {
  return viewportHeight - buttonBottom < tooltipHeight + GAP ? 'top' : 'bottom'
}
