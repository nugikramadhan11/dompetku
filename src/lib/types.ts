export type WalletKind = 'daily' | 'savings'
export type TxType = 'opening' | 'income' | 'expense' | 'transfer'
export type EntryType = Exclude<TxType, 'opening'>

/** Dompet beserta saldonya, yang selalu dihitung database dari transaksi. */
export interface Wallet {
  id: string
  kind: WalletKind
  name: string
  balance: number
}

export interface Category {
  id: string
  type: 'income' | 'expense'
  name: string
  icon: string
  sort_order: number
}

export interface TxInput {
  type: TxType
  amount: number
  wallet_id: string
  to_wallet_id: string | null
  category_id: string | null
  name: string
  description: string
  occurred_on: string
}

export interface Transaction extends TxInput {
  id: string
  created_at: string
  updated_at: string
}

export interface ReceiptItem {
  name: string
  qty: number
  /** Total baris (sudah dikali jumlah). */
  amount: number
}

export interface Receipt {
  transaction_id: string
  items: ReceiptItem[]
  photo_path: string
}

export interface Goal {
  id: string
  name: string
  target_amount: number
  target_date: string | null
  created_at: string
}

export interface DailyTotal {
  day: string
  income: number
  expense: number
}

export interface CategoryTotal {
  category_id: string
  total: number
}

export interface AuditEntry {
  id: number
  transaction_id: string
  action: 'update' | 'delete'
  old_data: Transaction
  new_data: Transaction | null
  changed_at: string
}
