import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useSession } from '../features/auth/session'
import { errorMessage, isNetworkError } from '../lib/errors'
import { dropPhoto, loadPhoto } from '../lib/photoStore'
import { dequeue, enqueue, readQueue, withQueued, type QueuedTx } from '../lib/queue'
import type { Wallet } from '../lib/types'
import { createWithReceipt, fetchReceipt, sendQueued } from './ledger'

interface Sync {
  retry: (id: string) => void
  discard: (id: string) => void
}

const SyncContext = createContext<Sync | null>(null)

export function useSync(): Sync {
  const sync = useContext(SyncContext)
  if (!sync) throw new Error('useSync harus dipakai di dalam SyncProvider')
  return sync
}

/** Kode galat Postgres (bukan galat jaringan atau sesi): mengirim ulang data yang sama tidak akan berhasil. */
const isRejection = (error: unknown) =>
  Boolean(error && typeof error === 'object' && 'code' in error && /^(P0001|2[23]\d{3}|42501)$/.test(String(error.code)))

/** Galat nota lain (mis. migrasi belum dijalankan) juga ditampilkan, supaya tidak menahan antrean diam-diam. */
const shouldStop = (error: unknown, item: QueuedTx) =>
  !isRejection(error) && (!item.items || isNetworkError(error) || /jwt|token/i.test(String((error as Error)?.message)))

async function send(userId: string, { id, input, items }: QueuedTx) {
  const photo = items && await loadPhoto(id)
  // Foto hilang dari HP: uangnya tetap harus tercatat.
  if (!items || !photo) return sendQueued(id, input)
  // Sudah sampai pada percobaan sebelumnya; jangan menimpa perubahan yang dibuat sesudahnya.
  if (await fetchReceipt(id)) return
  await createWithReceipt(userId, id, input, { items, photo })
}

/** Mengirim antrean offline begitu ada internet: saat aplikasi dibuka, kembali ke layar, atau tersambung lagi. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const client = useQueryClient()
  const running = useRef(false)

  const flush = useCallback(async () => {
    if (running.current || !navigator.onLine) return
    running.current = true
    let changed = false
    try {
      for (let item; (item = readQueue(user.id).find((q) => !q.error)); ) {
        try {
          await send(user.id, item)
        } catch (error) {
          if (shouldStop(error, item)) break
          enqueue(user.id, { ...item, error: errorMessage(error) })
          continue
        }
        // Pindahkan pengaruhnya dari antrean ke saldo bersamaan, supaya angka di layar tidak melompat.
        const sent = item
        client.setQueryData<Wallet[]>(['wallets'], (wallets) => wallets && withQueued(wallets, [sent]))
        dequeue(user.id, sent.id)
        if (sent.items) void dropPhoto(sent.id)
        changed = true
      }
    } finally {
      running.current = false
      if (changed) void client.invalidateQueries()
    }
  }, [client, user.id])

  useEffect(() => {
    const run = () => void flush()
    const online = () => { run(); void client.invalidateQueries() }
    run()
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', run)
    // Sinyal bisa pulih tanpa event 'online' (Wi-Fi tersambung tapi internetnya mati).
    const timer = setInterval(run, 30_000)
    return () => {
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', run)
      clearInterval(timer)
    }
  }, [client, flush])

  const sync = useMemo<Sync>(() => ({
    retry: (id) => {
      const item = readQueue(user.id).find((q) => q.id === id)
      if (item) enqueue(user.id, { ...item, error: undefined })
      void flush()
    },
    discard: (id) => { dequeue(user.id, id); void dropPhoto(id) },
  }), [flush, user.id])

  return <SyncContext value={sync}>{children}</SyncContext>
}
