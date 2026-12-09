import type { Grant, ProductId } from '../api/types'

export interface StoredPermission {
  orderId: string
  productId: ProductId
  token: string
  permissionExpiresAt: string
  grants: Grant[]
  quoteUsed: number
}

export interface PermissionSnapshot {
  records: StoredPermission[]
}

export type EntitlementStatus = 'checking' | 'locked' | 'granted'

export interface SelectedGrant {
  record: StoredPermission
  grant: Grant
  remaining: number | undefined
}
