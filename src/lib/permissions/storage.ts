import type { StoredPermission } from './types'

const KEY = 'qvatools.permissions.v1'

export interface PermissionStorage {
  read(): StoredPermission[]
  write(records: StoredPermission[]): void
}

export function sessionPermissionStorage(): PermissionStorage {
  return {
    read() {
      try {
        const raw = window.sessionStorage.getItem(KEY)
        if (!raw) return []
        const parsed: unknown = JSON.parse(raw)
        return Array.isArray(parsed) ? (parsed as StoredPermission[]) : []
      } catch {
        return []
      }
    },
    write(records) {
      try {
        window.sessionStorage.setItem(KEY, JSON.stringify(records))
      } catch {
        // Sin sessionStorage el permiso vive solo en memoria durante la sesión.
      }
    },
  }
}

export function memoryPermissionStorage(
  seed: StoredPermission[] = [],
): PermissionStorage {
  let records = [...seed]
  return {
    read: () => [...records],
    write: (next) => {
      records = [...next]
    },
  }
}
