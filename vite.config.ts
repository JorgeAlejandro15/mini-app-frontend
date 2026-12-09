import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        viewer: fileURLToPath(new URL('./viewer.html', import.meta.url)),
      },
    },
  },
  resolve:
    mode === 'test'
      ? { alias: { qrcode: 'qrcode/lib/index.js' } }
      : undefined,
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Los tests fijan la API local aunque .env.local apunte a un túnel de desarrollo.
    env: { VITE_API_BASE_URL: 'http://localhost:3000/api' },
  },
}))
