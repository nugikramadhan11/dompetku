import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { useDailyTotals, useFirstRecordDate, useRecentTransactions, useWallets } from '../../api/hooks'
import { Balance, WalletCard } from '../../components/Balance'
import { ExpenseChart } from '../../components/ExpenseChart'
import { Card, Empty, ErrorNote, Skeleton } from '../../components/ui'
import { dayBuckets, fillBuckets, sumRange } from '../../lib/analytics'
import { addDays, formatDay, startOfMonth, today } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import { greeting, HABIT_DAYS, OWNER, spendingNote } from '../../lib/personal'
import { useEditor } from '../transactions/editor'
import { TransactionList } from '../transactions/TransactionList'

const actions = [
  { label: 'Keluar', icon: ArrowUpRight, preset: { type: 'expense' }, tone: 'bg-teal-700 text-white' },
  { label: 'Masuk', icon: ArrowDownLeft, preset: { type: 'income' }, tone: 'bg-white' },
  { label: 'Transfer', icon: ArrowLeftRight, preset: { type: 'transfer', wallet: 'savings' }, tone: 'bg-white' },
] as const

export function DashboardPage() {
  const now = today()
  const monthStart = startOfMonth(now)
  const habitStart = addDays(now, -HABIT_DAYS)
  const wallets = useWallets()
  const totals = useDailyTotals(habitStart < monthStart ? habitStart : monthStart, now)
  const recent = useRecentTransactions(5)
  const first = useFirstRecordDate()
  const { openNew } = useEditor()

  const balance = (kind: string) => wallets.data?.find((w) => w.kind === kind)?.balance
  const total = wallets.data?.reduce((sum, w) => sum + w.balance, 0)
  const month = totals.data && sumRange(totals.data, monthStart, now)
  const show = (value: number | undefined) => (value === undefined ? '…' : formatRupiah(value))
  const error = wallets.error ?? totals.error ?? recent.error ?? first.error
  const retry = () => { void wallets.refetch(); void totals.refetch(); void recent.refetch(); void first.refetch() }

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-4 pb-1 pt-2">
        <div>
          <h1 className="text-[1.7rem] font-bold leading-tight tracking-tight">{greeting()}, {OWNER}</h1>
          <p className="mt-1 min-h-6 text-pretty text-muted">{totals.data && first.data !== undefined && spendingNote(totals.data, now, first.data)}</p>
        </div>
        <Link to="/pengaturan" aria-label="Pengaturan" className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-lg font-bold text-teal-700 shadow-soft lg:hidden">{OWNER[0]}</Link>
      </header>
      {error && <ErrorNote error={error} onRetry={retry} />}
      <WalletCard label="Uang jajan" value={balance('daily')}>
        <dl className="grid grid-cols-2 gap-4">
          <div><dt className="text-sm text-navy-300">Tabungan</dt><dd className="text-lg font-semibold"><Balance value={balance('savings')} /></dd></div>
          <div><dt className="text-sm text-navy-300">Total aset</dt><dd className="text-lg font-semibold"><Balance value={total} /></dd></div>
        </dl>
      </WalletCard>

      <div className="grid grid-cols-3 gap-3">
        {actions.map(({ label, icon: Icon, preset, tone }) => (
          <button key={label} type="button" onClick={() => openNew(preset)} className={`flex min-h-22 flex-col items-start justify-between rounded-3xl p-3.5 font-semibold shadow-soft transition-transform active:scale-[.97] ${tone}`}>
            <Icon size={22} aria-hidden />{label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Card title={formatDay(now, { month: 'long', year: 'numeric' })}>
            <dl className="grid grid-cols-2 gap-4">
              <div><dt className="text-sm text-muted">Pemasukan</dt><dd className="text-lg font-semibold text-teal-700">{show(month?.income)}</dd></div>
              <div><dt className="text-sm text-muted">Pengeluaran</dt><dd className="text-lg font-semibold">{show(month?.expense)}</dd></div>
            </dl>
          </Card>
          <Card title="Pengeluaran 7 hari terakhir" action={<Link to="/analisis" className="py-2 text-sm font-semibold text-teal-700">Analisis</Link>}>
            {totals.data ? <ExpenseChart buckets={fillBuckets(dayBuckets(now, 7), totals.data)} /> : <Skeleton className="h-48" />}
          </Card>
        </div>
        <Card title="Transaksi terbaru" action={<Link to="/riwayat" className="py-2 text-sm font-semibold text-teal-700">Lihat semua</Link>}>
          {recent.data ? (recent.data.length ? <TransactionList items={recent.data} /> : <Empty>Belum ada transaksi.</Empty>) : <Skeleton className="h-72" />}
        </Card>
      </div>
    </div>
  )
}
