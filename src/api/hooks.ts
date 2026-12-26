import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from './ledger'

export const useWallets = () => useQuery({ queryKey: ['wallets'], queryFn: api.fetchWallets })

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

/** Setelah perubahan apa pun, semua angka diambil ulang dari database. */
export function useLedgerMutation<T>(mutationFn: (input: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries() })
}
