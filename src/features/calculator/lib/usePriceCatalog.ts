import { useCallback, useEffect, useState } from 'react'
import type { Product, ProductId } from '../../../lib/api/types'
import { fetchProducts } from '../../../lib/api/products'
import { formatPayPrice } from './statusView'
import type { PriceStatus } from '../types'

export interface PriceCatalog {
  product: Product | undefined
  price: string | null
  status: PriceStatus
  error: string | null
  retry: () => void
}

export function usePriceCatalog(productId: ProductId): PriceCatalog {
  const [product, setProduct] = useState<Product | undefined>()
  const [price, setPrice] = useState<string | null>(null)
  const [status, setStatus] = useState<PriceStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    fetchProducts()
      .then(products => {
        if (!active) return
        const product = products.find(item => item.id === productId)
        if (!product) {
          setProduct(undefined)
          setPrice(null)
          setStatus('error')
          setError('Producto no disponible.')
          return
        }
        setProduct(product)
        setPrice(formatPayPrice(product.price))
        setStatus('ready')
        setError(null)
      })
      .catch(() => {
        if (!active) return
        setPrice(null)
        setStatus('error')
        setError('No se pudo consultar el precio.')
      })

    return () => {
      active = false
    }
  }, [productId, attempt])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt(n => n + 1)
  }, [])

  return { product, price, status, error, retry }
}
