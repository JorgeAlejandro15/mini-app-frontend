import { useSyncExternalStore } from 'react'
import type { Catalog, PublishedCatalogSnapshot, PublishCatalogResult } from '../types'

let published: PublishedCatalogSnapshot | null = null
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value
  Object.freeze(value)
  for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child)
  return value
}

export function getPublishedCatalog(): PublishedCatalogSnapshot | null {
  return published
}

export function subscribePublishedCatalog(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePublishedCatalog(): PublishedCatalogSnapshot | null {
  return useSyncExternalStore(
    subscribePublishedCatalog,
    getPublishedCatalog,
    getPublishedCatalog,
  )
}

export function setPublishedCatalog(input: {
  result: PublishCatalogResult
  catalog: Catalog
}): void {
  const { result, catalog } = input
  const snapshot: PublishedCatalogSnapshot = {
    slug: result.slug,
    publicUrl: result.publicUrl,
    expiresAt: result.expiresAt,
    catalog,
  }
  published = deepFreeze(structuredClone(snapshot))
  notify()
}

export function resetPublishedCatalog(): void {
  published = null
  notify()
}
