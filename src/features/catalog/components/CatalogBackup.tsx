import { type ChangeEvent } from 'react'
import { Download, Upload } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { CATALOG_MAX_BYTES } from '../constants'

interface CatalogBackupProps {
  canExport: boolean
  busy: boolean
  status?: string
  error?: string
  onExport: () => void
  onImportText: (text: string) => void
  onImportError: (message: string) => void
}

export function CatalogBackup({
  canExport,
  busy,
  status,
  error,
  onExport,
  onImportText,
  onImportError,
}: CatalogBackupProps) {
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      if (file.size > CATALOG_MAX_BYTES) {
        onImportError('El archivo supera el límite de 5 MB.')
      } else {
        onImportText(await file.text())
      }
    } catch {
      onImportError('No pudimos leer el archivo.')
    } finally {
      input.value = ''
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold tracking-tight text-ink">Respaldo</h2>
        <p className="text-xs leading-relaxed text-muted">
          Guarda o recupera el catálogo con sus fotos.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="secondary"
          onClick={onExport}
          disabled={!canExport || busy}
          icon={<Download size={16} aria-hidden="true" />}
        >
          Exportar JSON
        </Button>
        <label
          className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-medium text-ink hover:border-brand/50 ${
            busy ? 'opacity-45' : ''
          }`}
        >
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            disabled={busy}
            onChange={chooseFile}
          />
          <Upload size={16} aria-hidden="true" />
          Importar JSON
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" className="text-xs text-positive">
          {status}
        </p>
      ) : null}
    </section>
  )
}
