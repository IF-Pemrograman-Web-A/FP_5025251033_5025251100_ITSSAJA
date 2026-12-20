import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Semua request /api diteruskan ke backend Go (Tahap 2) sehingga tidak perlu CORS saat dev.
    proxy: {
      '/api': 'http://localhost:18080',
    },
  },
})
