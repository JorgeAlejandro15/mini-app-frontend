import { useEffect, useState } from 'react'
import { Check, Copy, Download, FileText, MessageCircle, QrCode, Share2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { openExternalLink } from '../../../lib/qvapay/sdk'
import { deliverBytes, deliverText } from '../../../lib/delivery/deliver'
import { messageForDeliveryError } from '../../../lib/delivery/errors'
import { toArrayBuffer } from '../lib/download'
import { groupCatalogProducts } from '../lib/catalog'
import { exportCatalogJson } from '../lib/importExport'
import { buildCatalogShareLink } from '../lib/share'
import type { PublishedCatalogSnapshot } from '../types'

interface CatalogResultProps {
  snapshot: PublishedCatalogSnapshot
  onCreateAnother: () => void
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  }
}

export function CatalogResult({ snapshot, onCreateAnother }: CatalogResultProps) {
  const [qrPng, setQrPng] = useState<Uint8Array | undefined>()
  const [qrUrl, setQrUrl] = useState<string | undefined>()
  const [qrError, setQrError] = useState<string>()
  const [actionError, setActionError] = useState<string>()
  const [copied, setCopied] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pngBusy, setPngBusy] = useState(false)
  const [svgBusy, setSvgBusy] = useState(false)
  const [jsonBusy, setJsonBusy] = useState(false)

  useEffect(() => {
    let active = true
    let url: string | undefined
    void import('../../../lib/qr/generate')
      .then(({ generateQrPng }) => generateQrPng(snapshot.publicUrl))
      .then((bytes) => {
        if (!active) return
        url = URL.createObjectURL(new Blob([toArrayBuffer(bytes)], { type: 'image/png' }))
        setQrPng(bytes)
        setQrUrl(url)
        setQrError(undefined)
      })
      .catch(() => {
        if (active) setQrError('No pudimos generar el QR. Puedes descargar el PDF sin él.')
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [snapshot.publicUrl])

  const expires = new Date(snapshot.expiresAt).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const { slug, publicUrl } = snapshot

  async function downloadPdf() {
    if (pdfBusy) return
    setActionError(undefined)
    setPdfBusy(true)
    let bytes: Uint8Array
    try {
      const { generateCatalogPdf } = await import('../../../lib/pdf/catalog')
      bytes = await generateCatalogPdf({
        catalog: snapshot.catalog,
        groups: groupCatalogProducts(snapshot.catalog.products),
        publicUrl: snapshot.publicUrl,
        expiresAt: snapshot.expiresAt,
        qrPng,
      })
    } catch {
      setActionError('No pudimos generar el PDF. Inténtalo de nuevo.')
      setPdfBusy(false)
      return
    }
    try {
      await deliverBytes(bytes, `catalogo-${slug}.pdf`, 'application/pdf')
    } catch (error) {
      setActionError(messageForDeliveryError(error))
    } finally {
      setPdfBusy(false)
    }
  }

  async function downloadQrPng() {
    if (pngBusy || !qrPng) return
    setActionError(undefined)
    setPngBusy(true)
    try {
      await deliverBytes(qrPng, `catalogo-${slug}-qr.png`, 'image/png')
    } catch (error) {
      setActionError(messageForDeliveryError(error))
    } finally {
      setPngBusy(false)
    }
  }

  async function downloadQrSvg() {
    if (svgBusy) return
    setActionError(undefined)
    setSvgBusy(true)
    try {
      const { generateQrSvg } = await import('../../../lib/qr/generate')
      const svg = await generateQrSvg(publicUrl)
      await deliverText(svg, `catalogo-${slug}-qr.svg`, 'image/svg+xml')
    } catch (error) {
      setActionError(messageForDeliveryError(error))
    } finally {
      setSvgBusy(false)
    }
  }

  async function downloadJson() {
    if (jsonBusy) return
    setActionError(undefined)
    setJsonBusy(true)
    try {
      await deliverText(
        exportCatalogJson(snapshot.catalog),
        `catalogo-${slug}.json`,
        'application/json',
      )
    } catch (error) {
      setActionError(messageForDeliveryError(error))
    } finally {
      setJsonBusy(false)
    }
  }

  async function shareOnWhatsApp() {
    setActionError(undefined)
    try {
      await openExternalLink(
        buildCatalogShareLink(publicUrl, snapshot.catalog.businessName),
      )
    } catch {
      setActionError('No pudimos abrir WhatsApp. Intenta de nuevo.')
    }
  }

  async function copyLink() {
    const ok = await copyText(publicUrl)
    setCopied(ok)
    if (!ok) setActionError('No pudimos copiar el enlace. Cópialo desde el campo.')
  }

  return (
    <div className="view-enter app-gutter mx-auto flex w-full max-w-xl flex-col gap-4 pt-6 pb-[calc(var(--nav-h)+1rem)]">
      <header className="flex flex-col gap-1.5">
        <span className="flex size-11 items-center justify-center rounded-xl bg-positive-soft text-positive">
          <Check size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <h1 className="text-[1.5rem] leading-tight font-bold tracking-[-0.03em] text-ink">
          Catálogo publicado
        </h1>
        <p className="text-[15px] leading-relaxed text-muted">
          Tu enlace público ya funciona hasta el {expires}. No podremos recuperarlo desde la app:
          guárdalo antes de salir.
        </p>
      </header>

      <section className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4">
        <label htmlFor="catalog-public-url" className="text-sm font-medium text-muted">
          Enlace público
        </label>
        <div className="flex gap-2">
          <input
            id="catalog-public-url"
            readOnly
            value={publicUrl}
            onFocus={(event) => event.currentTarget.select()}
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface-soft px-3.5 text-sm text-ink outline-none focus:border-brand"
          />
          <Button onClick={() => void copyLink()} icon={copied ? <Check size={16} /> : <Copy size={16} />}>
            {copied ? 'Copiado' : 'Copiar'}
          </Button>
        </div>
      </section>

      <section className="flex flex-col items-center gap-3 rounded-card border border-line bg-surface p-4">
        <h2 className="self-start text-sm font-semibold text-ink">Código QR</h2>
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="Código QR del catálogo"
            className="w-48 rounded-xl bg-white p-3"
            width={192}
            height={192}
          />
        ) : (
          <div className="flex h-48 w-48 items-center justify-center rounded-xl bg-white text-muted">
            <QrCode size={32} strokeWidth={1.6} aria-hidden="true" />
          </div>
        )}
        {qrError ? <p className="text-center text-xs text-muted">{qrError}</p> : null}
        <div className="grid w-full grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={() => void downloadQrPng()}
            disabled={!qrPng || pngBusy}
            aria-busy={pngBusy || undefined}
            icon={<Download size={16} aria-hidden="true" />}
          >
            {pngBusy ? 'Generando QR…' : 'QR PNG'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => void downloadQrSvg()}
            disabled={svgBusy}
            aria-busy={svgBusy || undefined}
            icon={<Download size={16} aria-hidden="true" />}
          >
            {svgBusy ? 'Generando QR…' : 'QR SVG'}
          </Button>
        </div>
      </section>

      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          onClick={() => void downloadPdf()}
          disabled={(!qrUrl && !qrError) || pdfBusy}
          aria-busy={pdfBusy || undefined}
          icon={<FileText size={18} aria-hidden="true" />}
        >
          {pdfBusy ? 'Generando PDF…' : 'Descargar PDF'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void shareOnWhatsApp()}
          icon={<MessageCircle size={18} aria-hidden="true" />}
        >
          Compartir por WhatsApp
        </Button>
        <Button
          variant="secondary"
          onClick={() => void downloadJson()}
          disabled={jsonBusy}
          aria-busy={jsonBusy || undefined}
          icon={<Share2 size={18} aria-hidden="true" />}
        >
          {jsonBusy ? 'Preparando JSON…' : 'Guardar JSON'}
        </Button>
        {actionError ? <p role="alert" className="text-xs font-medium text-danger">{actionError}</p> : null}
      </div>

      <Button variant="ghost" onClick={onCreateAnother}>
        Crear otro catálogo
      </Button>
    </div>
  )
}
