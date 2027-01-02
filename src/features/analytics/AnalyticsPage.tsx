import { useState } from 'react'
import { useOnline } from '../../lib/online'
import { useCategories, useCategoryTotals, useDailyTotals, useFirstRecordDate } from '../../api/hooks'
import { ExpenseChart } from '../../components/ExpenseChart'
import { Card, ErrorNote, PageTitle, Segmented, Skeleton } from '../../components/ui'
import { averagePerDay, buildBuckets, fillBuckets, sumRange, type Period } from '../../lib/analytics'
import { startOfMonth, startOfWeek, today } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import { CategoryBars } from './CategoryBars'

const periods: { value: Period; label: string }[] = [
  { value: 'day', label: 'Harian' }, { value: 'week', label: 'Mingguan' }, { value: 'month', label: 'Bulanan' },
]
const rangeNames: Record<Period, string> = { day: '14 hari terakhir', week: '8 minggu terakhir', month: '6 bulan terakhir' }

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold sm:text-lg">{formatRupiah(value)}</dd></div>
}

export function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>('day')
  const now = today()
  const buckets = buildBuckets(period, now)
  const from = buckets[0]!.from
  // Rentang terpanjang diambil sekali, lalu dipakai untuk ketiga tampilan.
  const totals = useDailyTotals(startOfMonth(now, -5), now)
  const byCategory = useCategoryTotals(from, now)
  const categories = useCategories()
  const first = useFirstRecordDate()
  const online = useOnline()
  const error = !online && totals.data ? null : totals.error ?? byCategory.error ?? categories.error ?? first.error
  const retry = () => { void totals.refetch(); void byCategory.refetch(); void categories.refetch(); void first.refetch() }

  if (!totals.data || !categories.data || first.data === undefined) {
    return <><PageTitle>Analisis</PageTitle>{error ? <ErrorNote error={error} onRetry={retry} /> : <Skeleton className="h-96" />}</>
  }
  const range = sumRange(totals.data, from, now)

  return (
    <>
      <PageTitle>Analisis</PageTitle>
      <div className="space-y-4">
        {error && <ErrorNote error={error} onRetry={retry} />}
        <Card title="Pengeluaran saat ini">
          <dl className="grid grid-cols-3 gap-3">
            <Stat label="Hari ini" value={sumRange(totals.data, now, now).expense} />
            <Stat label="Minggu ini" value={sumRange(totals.data, startOfWeek(now), now).expense} />
            <Stat label="Bulan ini" value={sumRange(totals.data, startOfMonth(now), now).expense} />
          </dl>
        </Card>
        <Segmented label="Periode" value={period} options={periods} onChange={setPeriod} />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <Card title={`Pengeluaran, ${rangeNames[period]}`}>
            <ExpenseChart buckets={fillBuckets(buckets, totals.data)} height={220} />
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-4">
              <Stat label="Total pemasukan" value={range.income} />
              <Stat label="Total pengeluaran" value={range.expense} />
              <div className="col-span-2"><Stat label="Rata-rata pengeluaran per hari" value={averagePerDay(range.expense, from, now, first.data)} /></div>
            </dl>
          </Card>
          <Card title={`Per kategori, ${rangeNames[period]}`}>
            {byCategory.data ? <CategoryBars totals={byCategory.data} categories={categories.data} /> : <Skeleton className="h-48" />}
          </Card>
        </div>
      </div>
    </>
  )
}
