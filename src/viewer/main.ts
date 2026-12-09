import { apiBaseUrl } from '../lib/api/config'
import { decryptBytes } from '../lib/delivery/crypto'
import { MAX_DELIVERY_BYTES } from '../lib/delivery/contracts'
import { toArrayBuffer } from '../lib/download'
import { parseViewerHash } from './parse'
import { isPdf, viewerErrorMessage } from './viewer-state'
import './viewer.css'

const payload = parseViewerHash(window.location.hash)
history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)

const status = required<HTMLParagraphElement>('status')
const fileName = required<HTMLParagraphElement>('file')
const download = required<HTMLAnchorElement>('download')
const open = required<HTMLAnchorElement>('open')

let blobUrl: string | undefined

function required<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Falta el elemento #${id}`)
  return element as T
}

function fail(message: string): void {
  status.textContent = message
  status.dataset.state = 'error'
  download.hidden = true
  open.hidden = true
}

function triggerDownload(url: string, name: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function load(): Promise<void> {
  if (!payload) {
    fail('El enlace está incompleto o no es válido. Vuelve a generar el archivo desde QvaTools.')
    return
  }

  let response: Response
  try {
    response = await fetch(
      `${apiBaseUrl()}/deliveries/${encodeURIComponent(payload.id)}`,
      {
        cache: 'no-store',
        credentials: 'omit',
        headers: { 'x-delivery-token': payload.token },
      },
    )
  } catch {
    fail(viewerErrorMessage({ status: 0 }))
    return
  }

  if (!response.ok) {
    let body: { code?: string; message?: string; retryAfterSeconds?: number } = {}
    try {
      body = (await response.json()) as typeof body
    } catch {
      body = {}
    }
    fail(viewerErrorMessage({ status: response.status, ...body }))
    return
  }

  const ciphertext = new Uint8Array(await response.arrayBuffer())
  if (ciphertext.length === 0 || ciphertext.length > MAX_DELIVERY_BYTES) {
    fail('El archivo recibido no es válido. Vuelve a generar el enlace desde QvaTools.')
    return
  }

  let plain: Uint8Array
  try {
    plain = await decryptBytes(ciphertext, payload.key, payload.iv, {
      name: payload.name,
      type: payload.type,
    })
  } catch {
    fail('No pudimos descifrar el archivo. Vuelve a generar el enlace desde QvaTools.')
    return
  }

  blobUrl = URL.createObjectURL(
    new Blob([toArrayBuffer(plain)], { type: payload.type }),
  )

  fileName.textContent = payload.name
  fileName.hidden = false
  status.textContent = 'Archivo listo. La descarga debería empezar ahora.'
  status.dataset.state = 'ready'
  download.href = blobUrl
  download.download = payload.name
  download.hidden = false
  if (isPdf(payload.type)) {
    open.href = blobUrl
    open.hidden = false
  }

  triggerDownload(blobUrl, payload.name)
}

window.addEventListener('pagehide', () => {
  if (blobUrl) URL.revokeObjectURL(blobUrl)
})

void load()
