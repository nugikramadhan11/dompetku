import { effectOn } from './ledger'
import type { ReceiptItem, TxInput, Wallet } from './types'

/** Transaksi yang dicatat tanpa internet, menunggu dikirim. Disimpan di HP ini, terpisah per akun. */
export interface QueuedTx {
  id: string
  input: TxInput
  /** Rincian nota; fotonya ada di photoStore dengan id yang sama. */
  items?: ReceiptItem[]
  /** Diisi bila server menolak; tidak dikirim ulang sampai pengguna memintanya. */
  error?: string
}

const key = (userId: string) => `dompet-antrean:${userId}`
const listeners = new Set<() => void>()
const empty: QueuedTx[] = []
let cache: { raw: string | null; items: QueuedTx[] } = { raw: null, items: empty }

/** Referensinya sama selama isinya tidak berubah, seperti syarat useSyncExternalStore. */
export function readQueue(userId: string): QueuedTx[] {
  const raw = localStorage.getItem(key(userId))
  if (raw !== cache.raw) {
    let items = empty
    try { items = raw ? JSON.parse(raw) as QueuedTx[] : empty } catch { /* data rusak dianggap kosong */ }
    cache = { raw, items }
  }
  return cache.items
}

function write(userId: string, items: QueuedTx[]) {
  if (items.length) localStorage.setItem(key(userId), JSON.stringify(items))
  else localStorage.removeItem(key(userId))
  listeners.forEach((notify) => notify())
}

export const enqueue = (userId: string, item: QueuedTx) =>
  write(userId, [...readQueue(userId).filter((q) => q.id !== item.id), item])

export const dequeue = (userId: string, id: string) =>
  write(userId, readQueue(userId).filter((q) => q.id !== id))

export function subscribeQueue(notify: () => void) {
  listeners.add(notify)
  window.addEventListener('storage', notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', notify)
  }
}

/** Saldo dari server ditambah pengaruh transaksi yang belum terkirim. Yang ditolak server tidak dihitung. */
export const withQueued = (wallets: Wallet[], queue: QueuedTx[]): Wallet[] =>
  wallets.map((w) => ({ ...w, balance: queue.reduce((sum, q) => sum + (q.error ? 0 : effectOn(w.id, q.input)), w.balance) }))
