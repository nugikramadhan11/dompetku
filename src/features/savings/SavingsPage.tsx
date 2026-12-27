import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useGoals, useTransactions, useWallets } from '../../api/hooks'
import { Balance, HideBalanceButton, WalletCard } from '../../components/Balance'
import { Button, Card, Empty, ErrorNote, Meter, PageTitle, Skeleton } from '../../components/ui'
import { formatDay } from '../../lib/date'
import { allocateGoals } from '../../lib/ledger'
import { formatRupiah } from '../../lib/money'
import type { Goal } from '../../lib/types'
import { useEditor } from '../transactions/editor'
import { TransactionList } from '../transactions/TransactionList'
import { GoalForm } from './GoalForm'

export function SavingsPage() {
  const wallets = useWallets()
  const savings = wallets.data?.find((w) => w.kind === 'savings')
  if (savings) return <Savings walletId={savings.id} balance={savings.balance} />
  return <><PageTitle>Tabungan</PageTitle>{wallets.error ? <ErrorNote error={wallets.error} onRetry={() => void wallets.refetch()} /> : <Skeleton className="h-96" />}</>
}

function Savings({ walletId, balance }: { walletId: string; balance: number }) {
  const goals = useGoals()
  const history = useTransactions({ walletId })
  const { openNew } = useEditor()
  const [form, setForm] = useState<{ goal?: Goal } | null>(null)
  const items = history.data?.pages.flat() ?? []

  return (
    <>
      <PageTitle action={<HideBalanceButton />}>Tabungan</PageTitle>
      <div className="space-y-4">
        <WalletCard kind="savings" label="Saldo tabungan" value={balance}>
          <div className="grid grid-cols-2 gap-2 lg:max-w-sm">
            <Button variant="onDark" onClick={() => openNew({ type: 'transfer', wallet: 'daily' })}>Tambah dana</Button>
            <Button variant="onDark" onClick={() => openNew({ type: 'transfer', wallet: 'savings' })}>Ambil dana</Button>
          </div>
        </WalletCard>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <Card title="Target" action={<button type="button" onClick={() => setForm({})} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-teal"><Plus size={17} aria-hidden />Target baru</button>}>
            {goals.error && !goals.data ? <ErrorNote error={goals.error} onRetry={() => void goals.refetch()} /> : !goals.data ? <Skeleton className="h-24" />
              : goals.data.length === 0 ? <Empty>Belum ada target. Buat satu untuk melihat progresnya.</Empty> : (
                <ul className="space-y-2">
                  {allocateGoals(goals.data, balance).map((goal) => (
                    <li key={goal.id}>
                      <button type="button" onClick={() => setForm({ goal: goals.data.find((g) => g.id === goal.id) })} className="-mx-2 w-[calc(100%+1rem)] rounded-xl p-2 text-left hover:bg-yale-tint">
                        <span className="flex justify-between gap-3 font-medium"><span className="truncate">{goal.name}</span><span>{goal.percent}%</span></span>
                        <span className="my-2 block"><Meter percent={goal.percent} label={goal.name} /></span>
                        <span className="flex flex-wrap justify-between gap-x-3 text-sm text-muted">
                          <span><Balance value={goal.filled} /> dari {formatRupiah(goal.target_amount)}</span>
                          {goal.target_date && <span>{formatDay(goal.target_date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            {(goals.data?.length ?? 0) > 1 && <p className="mt-3 text-sm text-muted">Tabungan mengisi target dari yang paling atas, jadi uang yang sama tidak dihitung dua kali.</p>}
          </Card>
          <Card title="Riwayat tabungan">
            {history.error && !items.length ? <ErrorNote error={history.error} onRetry={() => void history.refetch()} /> : history.isPending ? <Skeleton className="h-48" /> : <TransactionList items={items} walletId={walletId} />}
            {history.hasNextPage && <Button variant="secondary" className="mt-4 w-full" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>Muat lebih banyak</Button>}
          </Card>
        </div>
      </div>
      {form && <GoalForm goal={form.goal} onClose={() => setForm(null)} />}
    </>
  )
}
