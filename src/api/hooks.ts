import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { useSession } from '../features/auth/session'
import { readQueue, subscribeQueue, withQueued } from '../lib/queue'
import type { Wallet } from '../lib/types'
import * as api from './ledger'

export function useQueue() {
  const { user } = useSession()
  return useSyncExternalStore(subscribeQueue, () => readQueue(user.id))
}

/** Saldo sudah termasuk transaksi offline yang belum terkirim. */
export function useWallets() {
  const queue = useQueue()
  const select = useCallback((wallets: Wallet[]) => (queue.length ? withQueued(wallets, queue) : wallets), [queue])
  return useQuery({ queryKey: ['wallets'], queryFn: api.fetchWallets, select })
}

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: api.fetchCategories })

export const useRecentTransactions = (limit: number) =>
  useQuery({ queryKey: ['transactions', 'recent', limit], queryFn: () => api.fetchTransactions({}, 0, limit) })

export const useTransactions = (filters: api.TxFilters) =>
  useInfiniteQuery({
    queryKey: ['transactions', 'list', filters],
    queryFn: ({ pageParam }) => api.fetchTransactions(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length === api.PAGE_SIZE ? pages.length * api.PAGE_SIZE : undefined),
  })

export const useDailyTotals = (from: string, to: string) =>
  useQuery({ queryKey: ['daily-totals', from, to], queryFn: () => api.fetchDailyTotals(from, to) })

export const useCategoryTotals = (from: string, to: string) =>
  useQuery({ queryKey: ['category-totals', from, to], queryFn: () => api.fetchCategoryTotals(from, to) })

export const useFirstRecordDate = () => useQuery({ queryKey: ['first-record'], queryFn: api.fetchFirstRecordDate })

export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: api.fetchGoals })

export const useAudit = () => useQuery({ queryKey: ['audit'], queryFn: api.fetchAudit })

export const useReceipt = (transactionId: string | undefined) =>
  useQuery({ queryKey: ['receipts', transactionId], queryFn: () => api.fetchReceipt(transactionId!), enabled: Boolean(transactionId) })

/** Hanya untuk penanda di daftar; bila gagal dimuat, daftarnya tetap tampil tanpa penanda. */
export const useReceiptIds = () => useQuery({ queryKey: ['receipts', 'ids'], queryFn: api.fetchReceiptIds })

/** Foto tidak pernah berubah dan terlalu besar untuk cache offline. */
export const usePhoto = (path: string) =>
  useQuery({ queryKey: ['photo', path], queryFn: () => api.fetchPhoto(path), staleTime: Infinity, gcTime: 5 * 60_000 })

/** Setelah perubahan apa pun, semua angka diambil ulang dari database. */
export function useLedgerMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient()
  // Saat offline belum ada yang baru di server, jadi formulir tidak perlu menunggu pengambilan ulang.
  return useMutation({ mutationFn, onSettled: (result) => (result === 'queued' || !navigator.onLine ? undefined : client.invalidateQueries()) })
}
