import { defineConfig } from 'vite'

// React llama a /api. Vite reenvía esas solicitudes a Express.
export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
})
