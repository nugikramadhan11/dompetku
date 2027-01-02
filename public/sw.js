// Menyimpan kerangka aplikasi supaya bisa dibuka tanpa internet. Data keuangan tidak disimpan di sini.
// __VERSION__, __ASSETS__, dan __OCR__ diisi saat build (lihat vite.config.ts).
const CACHE = 'dompet-__VERSION__'
const ASSETS = __ASSETS__
// Terpisah dari versi aplikasi, supaya tidak diunduh ulang setiap ada pembaruan.
const OCR_CACHE = 'dompet-pembaca-nota'
const OCR = __OCR__

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dompet-') && key !== CACHE && key !== OCR_CACHE) await caches.delete(key)
    await self.clients.claim()
  })())
})

async function downloadOcr() {
  const cache = await caches.open(OCR_CACHE)
  for (const old of await cache.keys()) if (!OCR.includes(new URL(old.url).pathname)) await cache.delete(old)
  for (const file of OCR) if (!(await cache.match(file, { ignoreVary: true }))) await cache.add(file)
}

self.addEventListener('message', (event) => {
  // Gagal (sinyal putus) tidak apa-apa: dicoba lagi saat aplikasi dibuka berikutnya.
  if (event.data === 'unduh-pembaca-nota') event.waitUntil(downloadOcr().catch(() => undefined))
})

/** Versi terbaru bila jaringan menjawab dalam 3 detik, selain itu kerangka yang tersimpan. */
async function page(request) {
  const cached = await caches.match('/', { ignoreVary: true })
  if (!cached) return fetch(request)
  const timeout = new Promise((resolve) => setTimeout(resolve, 3000, cached))
  return Promise.race([fetch(request).then((r) => (r.ok ? r : cached)).catch(() => cached), timeout])
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin) return
  if (request.mode === 'navigate') event.respondWith(page(request))
  else if (ASSETS.includes(url.pathname) || OCR.includes(url.pathname)) event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)))
})
