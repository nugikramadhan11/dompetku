import type { Goal, TxInput, Wallet } from './types'

/** Pengaruh sebuah transaksi pada saldo satu dompet. Aturannya sama dengan view `wallet_balances`. */
export function effectOn(walletId: string, tx: TxInput): number {
  if (tx.type === 'transfer') {
    return (tx.to_wallet_id === walletId ? tx.amount : 0) - (tx.wallet_id === walletId ? tx.amount : 0)
  }
  if (tx.wallet_id !== walletId) return 0
  return tx.type === 'expense' ? -tx.amount : tx.amount
}

/** Perkiraan saldo setelah `next` disimpan; `previous` diisi bila sedang mengedit. */
export function previewBalance(wallet: Wallet, next: TxInput, previous?: TxInput): number {
  return wallet.balance - (previous ? effectOn(wallet.id, previous) : 0) + effectOn(wallet.id, next)
}

export interface GoalProgress extends Goal {
  filled: number
  percent: number
}

/**
 * Tabungan mengisi target berurutan dari yang paling lama dibuat, sehingga
 * uang yang sama tidak pernah dihitung untuk dua target.
 */
export function allocateGoals(goals: Goal[], savings: number): GoalProgress[] {
  let left = Math.max(savings, 0)
  return goals.map((goal) => {
    const filled = Math.min(left, goal.target_amount)
    left -= filled
    return { ...goal, filled, percent: Math.floor((filled / goal.target_amount) * 100) }
  })
}
