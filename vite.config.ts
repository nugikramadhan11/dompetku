import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const demoBackend = process.env.DEMO_BACKEND

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Hanya aktif saat `npm run demo`.
  server: demoBackend
    ? { proxy: { '/supabase': { target: demoBackend, rewrite: (path) => path.replace(/^\/supabase/, '') } } }
    : undefined,
})
