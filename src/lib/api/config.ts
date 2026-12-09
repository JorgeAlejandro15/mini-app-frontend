/** La URL de la API se fija en tiempo de build; nunca secretos. */
export function apiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL
  const raw =
    typeof configured === 'string' && configured.trim()
      ? configured.trim()
      : import.meta.env.DEV
        ? 'http://localhost:3000/api'
        : '/api'
  return raw.replace(/\/+$/, '')
}
