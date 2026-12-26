import { supabase } from '../lib/supabase'
import type { AuditEntry, Category, CategoryTotal, DailyTotal, Goal, Transaction, TxInput, TxType, Wallet } from '../lib/types'

export const PAGE_SIZE = 30

export interface TxFilters {
  from?: string
  to?: string
  type?: TxType
  walletId?: string
  categoryId?: string
}

async function unwrap<T>(request: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await request
  if (error) throw error
  return data as T
}

/** Untuk edit/hapus: nol baris berarti datanya sudah tidak ada, jangan dianggap berhasil. */
async function expectRow(request: PromiseLike<{ data: unknown; error: unknown }>): Promise<void> {
  const rows = await unwrap<unknown[]>(request)
  if (rows.length === 0) throw new Error('Data sudah tidak ada. Mungkin sudah dihapus dari perangkat lain.')
}

export const fetchWallets = () =>
  unwrap<Wallet[]>(supabase.from('wallet_balances').select('id,kind,name,balance').order('kind'))

export const fetchCategories = () =>
  unwrap<Category[]>(supabase.from('categories').select('id,type,name,icon,sort_order').order('sort_order'))

export function fetchTransactions(filters: TxFilters, offset = 0, limit = PAGE_SIZE) {
  let query = supabase.from('transactions').select('*')
  if (filters.from) query = query.gte('occurred_on', filters.from)
  if (filters.to) query = query.lte('occurred_on', filters.to)
  if (filters.type) query = query.eq('type', filters.type)
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
  if (filters.walletId) query = query.or(`wallet_id.eq.${filters.walletId},to_wallet_id.eq.${filters.walletId}`)
  return unwrap<Transaction[]>(
    query
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + limit - 1),
  )
}

export async function fetchFirstRecordDate(): Promise<string | null> {
  const rows = await unwrap<{ occurred_on: string }[]>(
    supabase.from('transactions').select('occurred_on').order('occurred_on', { ascending: true }).limit(1),
  )
  return rows[0]?.occurred_on ?? null
}

/**
 * `id` dibuat di perangkat. Bila sinyal putus lalu tombol simpan ditekan lagi,
 * baris yang sama diperbarui, bukan tercatat dua kali.
 */
export const createTransaction = (id: string, input: TxInput) =>
  unwrap<null>(supabase.from('transactions').upsert({ id, ...input }))

export const updateTransaction = (id: string, input: TxInput) =>
  expectRow(supabase.from('transactions').update(input).eq('id', id).select('id'))

export const deleteTransaction = (id: string) =>
  expectRow(supabase.from('transactions').delete().eq('id', id).select('id'))

export const fetchDailyTotals = (from: string, to: string) =>
  unwrap<DailyTotal[]>(supabase.rpc('daily_totals', { p_from: from, p_to: to }))

export const fetchCategoryTotals = (from: string, to: string) =>
  unwrap<CategoryTotal[]>(supabase.rpc('category_totals', { p_from: from, p_to: to }))

export const initializeLedger = (savings: number, daily: number, date: string) =>
  unwrap<null>(supabase.rpc('initialize_ledger', { p_savings: savings, p_daily: daily, p_date: date }))

export const fetchGoals = () => unwrap<Goal[]>(supabase.from('savings_goals').select('*').order('created_at'))

export type GoalInput = Pick<Goal, 'name' | 'target_amount' | 'target_date'>

export const createGoal = (id: string, input: GoalInput) =>
  unwrap<null>(supabase.from('savings_goals').upsert({ id, ...input }))

export const updateGoal = (id: string, input: GoalInput) =>
  expectRow(supabase.from('savings_goals').update(input).eq('id', id).select('id'))

export const deleteGoal = (id: string) => expectRow(supabase.from('savings_goals').delete().eq('id', id).select('id'))

export const fetchAudit = () =>
  unwrap<AuditEntry[]>(supabase.from('transaction_audit').select('*').order('changed_at', { ascending: false }).limit(50))
