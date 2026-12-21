import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function serviceWorker(): Plugin {
  return {
    name: 'itssaja-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [
        '/',
        ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `/${f}`),
        '/manifest.webmanifest',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        '/images/rektorat.jpg',
      ]
      const template = readFileSync(new URL('./sw.template.js', import.meta.url), 'utf8')
      const version = createHash('sha256').update(template + files.join()).digest('hex').slice(0, 10)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template.replace("-__VERSION__'", `-${version}'`).replace('= __PRECACHE__', `= ${JSON.stringify(files)}`),
      })
    },
  }
}

// Semua request /api diteruskan ke backend Go
const proxy = { '/api': 'http://localhost:18080' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  server: { port: 5173, proxy },
  preview: { proxy },
})
