/**
 * Retícula de columnas para los PDF.
 *
 * Las columnas se derivan de fracciones de un ancho contenido, de modo que
 * los valores alineados a la derecha compartan el mismo borde y no se pisen.
 */

export interface ColumnSpec<K extends string> {
  key: K
  fraction: number
}

export interface Column<K extends string> {
  key: K
  left: number
  right: number
  width: number
}

export type ColumnMap<K extends string> = Record<K, Column<K>>

export function buildColumns<K extends string>(
  startX: number,
  totalWidth: number,
  specs: readonly ColumnSpec<K>[],
): ColumnMap<K> {
  const columns = {} as ColumnMap<K>
  let cursor = startX
  for (const spec of specs) {
    const width = totalWidth * spec.fraction
    columns[spec.key] = { key: spec.key, left: cursor, right: cursor + width, width }
    cursor += width
  }
  return columns
}

/** X desde la que se dibuja un texto alineado a la derecha dentro de una columna. */
export function rightEdge(column: Column<string>, padding: number): number {
  return column.right - padding
}

/** X desde la que se dibuja un texto alineado a la izquierda dentro de una columna. */
export function leftEdge(column: Column<string>, padding: number): number {
  return column.left + padding
}
