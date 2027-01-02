import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, Target } from 'lucide-react'
import { Link } from 'react-router'
import { useDailyTotals, useFirstRecordDate, useRecentTransactions, useWallets } from '../../api/hooks'
import { Balance, HideBalanceButton } from '../../components/Balance'
import { ExpenseChart } from '../../components/ExpenseChart'
import { Card, Empty, ErrorNote, Skeleton } from '../../components/ui'
import { dayBuckets, fillBuckets, sumRange } from '../../lib/analytics'
import { addDays, formatDay, startOfMonth, today } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import { greeting, HABIT_DAYS, OWNER, spendingNote } from '../../lib/personal'
import { useOnline } from '../../lib/online'
import { PendingList } from '../transactions/PendingList'
import { useEditor } from '../transactions/editor'
import { TransactionList } from '../transactions/TransactionList'

const actions = [
  { label: 'Keluar', icon: ArrowUpRight, preset: { type: 'expense' } },
  { label: 'Masuk', icon: ArrowDownLeft, preset: { type: 'income' } },
  { label: 'Transfer', icon: ArrowLeftRight, preset: { type: 'transfer', wallet: 'savings' } },
] as const
const actionClass = 'group flex min-h-20 flex-col items-center justify-center gap-2 text-sm font-semibold'
const actionIcon = 'grid size-13 place-items-center rounded-full grad-action text-white transition-transform group-active:scale-90'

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
  const online = useOnline()
  // Saat offline, data terakhir tetap tampil dan keterangannya sudah ada di Layout.
  const error = !online && wallets.data ? null : wallets.error ?? totals.error ?? recent.error ?? first.error
  const retry = () => { void wallets.refetch(); void totals.refetch(); void recent.refetch(); void first.refetch() }

  return (
    <div className="space-y-4">
      <header className="band pb-20">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-lg font-semibold">{greeting()}, {OWNER}</h1>
          <Link viewTransition to="/pengaturan" aria-label="Pengaturan" className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-lg font-bold text-yale lg:hidden">{OWNER[0]}</Link>
        </div>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-yale-soft">Uang jajan</div>
            <div className="text-[clamp(2.25rem,11.5vw,3.5rem)] font-bold leading-tight tracking-tight"><Balance value={balance('daily')} /></div>
          </div>
          {/* Kancing dompet: menempel di tepi layar, membuka/menutup saldo. */}
          <HideBalanceButton edge className="-mr-4 mb-1 w-17 bg-white/15 hover:bg-white/25 lg:-mr-8" />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
          <div><dt className="text-sm text-yale-soft">Tabungan</dt><dd className="text-lg font-semibold"><Balance value={balance('savings')} /></dd></div>
          <div><dt className="text-sm text-yale-soft">Total aset</dt><dd className="text-lg font-semibold"><Balance value={total} /></dd></div>
        </dl>
      </header>

      <div className="card -mt-16 grid grid-cols-4 px-2 py-4">
        {actions.map(({ label, icon: Icon, preset }) => (
          <button key={label} type="button" onClick={() => openNew(preset)} className={actionClass}>
            <span className={actionIcon}><Icon size={24} aria-hidden /></span>{label}
          </button>
        ))}
        <Link viewTransition to="/tabungan" className={actionClass}>
          <span className={actionIcon}><Target size={24} aria-hidden /></span>Target
        </Link>
      </div>

      {error && <ErrorNote error={error} onRetry={retry} />}
      <PendingList />
      <Link viewTransition to="/analisis" className="flex min-h-14 items-center gap-3 rounded-2xl grad-note px-4 py-3 text-[15px] font-medium text-teal-dark">
        <span className="min-w-0 flex-1 text-pretty">{totals.data && first.data !== undefined ? spendingNote(totals.data, now, first.data) : '…'}</span>
        <ChevronRight size={19} className="shrink-0" aria-hidden />
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Card title={formatDay(now, { month: 'long', year: 'numeric' })}>
            <dl className="grid grid-cols-2 gap-4">
              <div><dt className="flex items-center gap-1 text-sm text-muted"><ArrowDownLeft size={16} className="text-teal" aria-hidden />Pemasukan</dt><dd className="text-lg font-semibold text-teal">{show(month?.income)}</dd></div>
              <div><dt className="flex items-center gap-1 text-sm text-muted"><ArrowUpRight size={16} aria-hidden />Pengeluaran</dt><dd className="text-lg font-semibold">{show(month?.expense)}</dd></div>
            </dl>
          </Card>
          <Card title="Transaksi terbaru" action={<Link viewTransition to="/riwayat" className="py-2 text-sm font-semibold text-teal">Lihat semua</Link>}>
            {recent.data ? (recent.data.length ? <TransactionList items={recent.data} /> : <Empty>Belum ada transaksi.</Empty>) : <Skeleton className="h-72" />}
          </Card>
        </div>
        <Card title="Pengeluaran 7 hari terakhir" action={<Link viewTransition to="/analisis" className="py-2 text-sm font-semibold text-teal">Analisis</Link>}>
          {totals.data ? <ExpenseChart buckets={fillBuckets(dayBuckets(now, 7), totals.data)} /> : <Skeleton className="h-48" />}
        </Card>
      </div>
    </div>
  )
}
