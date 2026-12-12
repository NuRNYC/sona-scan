import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build into the FastAPI static folder so the Python server serves it at /v2/.
// `npm run dev` proxies API and data calls to the running FastAPI server on :8000.
export default defineConfig({
  plugins: [react()],
  base: '/v2/',
  build: { outDir: '../sona_scan/static/v2', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8000', '/data': 'http://localhost:8000' },
  },
})
