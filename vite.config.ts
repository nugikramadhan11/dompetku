import tailwindcss from '@tailwindcss/vite'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const demoBackend = process.env.DEMO_BACKEND

/** Mengisi daftar file di dist/sw.js. File pembaca nota didaftar terpisah karena besar. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    async writeBundle({ dir }, bundle) {
      const isOcr = (file: string) => /tesseract-core|worker\.min/.test(file)
      const all = Object.keys(bundle).filter((file) => file !== 'index.html').map((file) => `/${file}`)
      const files = all.filter((file) => !isOcr(file))
      const ocr = ['/ocr/ind.traineddata.gz', ...all.filter(isOcr)]
      if (ocr.length !== 3) throw new Error(`File pembaca nota tidak lengkap: ${ocr}`)
      const assets = ['/', '/icon.svg', '/icon-192.png', '/manifest.webmanifest', ...files.sort()]
      const html = await readFile(join(dir!, 'index.html'), 'utf8')
      const version = createHash('sha256').update(html + assets.join()).digest('hex').slice(0, 12)
      const target = join(dir!, 'sw.js')
      const source = await readFile(target, 'utf8')
      await writeFile(target, source.replace("'dompet-__VERSION__'", `'dompet-${version}'`).replace('= __ASSETS__', `= ${JSON.stringify(assets)}`).replace('= __OCR__', `= ${JSON.stringify(ocr)}`))
    },
  }
}

const proxy = demoBackend
  ? { '/supabase': { target: demoBackend, rewrite: (path: string) => path.replace(/^\/supabase/, '') } }
  : undefined

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  // Proxy hanya aktif saat `npm run demo` dan pengujian.
  server: { proxy },
  preview: { proxy },
})
