import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { QueryClient, type Query } from '@tanstack/react-query'
import { PersistQueryClientProvider, type PersistedClient } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'

const WEEK = 7 * 24 * 60 * 60_000

// networkMode 'always': saat offline langsung tampil pesan galat, bukan menunggu tanpa kabar.
const client = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', staleTime: 10_000, gcTime: WEEK, retry: 1, refetchOnWindowFocus: 'always' },
    mutations: { networkMode: 'always' },
  },
})

// Gagal mengambil ulang saat offline tidak boleh membuang data lama, jadi yang disimpan datanya saja tanpa galatnya.
const serialize = (client: PersistedClient) => JSON.stringify({
  ...client,
  clientState: {
    ...client.clientState,
    queries: client.clientState.queries.map((query) => ({ ...query, state: { ...query.state, status: 'success', error: null } })),
  },
})

// Selalu diambil ulang dari server saat aplikasi dibuka (onSuccess di bawah).
// Data terakhir disimpan di HP supaya aplikasi tetap bisa dibuka dan dipakai mencatat saat offline.
const persistOptions = {
  persister: createSyncStoragePersister({ storage: window.localStorage, key: 'dompet-cache', serialize }),
  maxAge: WEEK,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) => query.queryKey[0] !== 'photo' && query.state.data !== undefined,
  },
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  // Pembaca nota (sekitar 5 MB) diunduh sekali di belakang layar, setelah aplikasinya sendiri siap.
  void navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage('unduh-pembaca-nota'))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={client} persistOptions={persistOptions} onSuccess={() => client.invalidateQueries()}><App /></PersistQueryClientProvider>
  </StrictMode>,
)
