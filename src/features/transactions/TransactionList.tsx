import { ArrowLeftRight, Flag, ReceiptText } from 'lucide-react'
import { useCategories, useReceiptIds, useWallets } from '../../api/hooks'
import { categoryIcon } from '../../components/icons'
import { formatDayHeading } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import type { Transaction } from '../../lib/types'
import { useEditor } from './editor'

export const typeLabels = { opening: 'Saldo awal', income: 'Pemasukan', expense: 'Pengeluaran', transfer: 'Transfer' }

/**
 * Daftar transaksi yang dikelompokkan per tanggal. Ketuk baris untuk mengubah.
 * Dengan `walletId`, transfer diberi tanda +/− dari sudut pandang dompet itu.
 */
export function TransactionList({ items, walletId }: { items: Transaction[]; walletId?: string }) {
  const { openEdit } = useEditor()
  const wallets = new Map(useWallets().data?.map((w) => [w.id, w.name]))
  const categories = new Map(useCategories().data?.map((c) => [c.id, c]))
  const receipts = new Set(useReceiptIds().data)
  const days = new Map<string, Transaction[]>()
  for (const item of items) days.set(item.occurred_on, [...(days.get(item.occurred_on) ?? []), item])

  return [...days].map(([day, rows]) => (
    <section key={day} className="mt-4 first:mt-0">
      <h3 className="mb-1 text-sm font-medium text-muted">{formatDayHeading(day)}</h3>
      <ul className="divide-y divide-line">
        {rows.map((tx) => {
          const category = tx.category_id ? categories.get(tx.category_id) : undefined
          const Icon = tx.type === 'transfer' ? ArrowLeftRight : tx.type === 'opening' ? Flag : categoryIcon(category?.icon)
          const label = category?.name ?? typeLabels[tx.type]
          const source = tx.type === 'transfer'
            ? `${wallets.get(tx.wallet_id) ?? ''} → ${wallets.get(tx.to_wallet_id!) ?? ''}`
            : wallets.get(tx.wallet_id)
          const incoming = tx.type === 'income' || (tx.type === 'transfer' && tx.to_wallet_id === walletId)
          const outgoing = tx.type === 'expense' || (tx.type === 'transfer' && tx.wallet_id === walletId)
          return (
            <li key={tx.id}>
              <button type="button" onClick={() => openEdit(tx)} className="-mx-2 flex min-h-16 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-yale-tint">
                <span className={`grid size-11 shrink-0 place-items-center rounded-full ${tx.type === 'income' ? 'bg-teal-tint text-teal' : 'bg-yale-tint text-yale'}`}><Icon size={19} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium"><span className="truncate">{tx.name}</span>{receipts.has(tx.id) && <ReceiptText size={15} className="shrink-0 text-teal" role="img" aria-label="Ada nota" />}</span>
                  <span className="block truncate text-sm text-muted">{[label !== tx.name && label, source].filter(Boolean).join(' · ')}</span>
                </span>
                <span className={`shrink-0 font-semibold tabular-nums ${incoming ? 'text-teal' : ''}`}>
                  <span className="sr-only">{typeLabels[tx.type]} </span>
                  {incoming ? '+' : outgoing ? '−' : ''}{formatRupiah(tx.amount)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  ))
}
