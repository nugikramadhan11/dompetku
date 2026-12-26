import { lazy, Suspense } from 'react'
import type { Bucket } from '../lib/analytics'
import { formatRupiah } from '../lib/money'
import { Empty } from './ui'

// Recharts cukup besar; dimuat belakangan agar saldo tampil lebih dulu di HP.
const ExpensePlot = lazy(() => import('./ExpensePlot'))

export function ExpenseChart({ buckets, height = 190 }: { buckets: Bucket[]; height?: number }) {
  if (buckets.every((bucket) => bucket.expense === 0)) return <Empty>Belum ada pengeluaran di periode ini.</Empty>
  return (
    <>
      <div style={{ height }} aria-hidden>
        <Suspense fallback={null}><ExpensePlot buckets={buckets} /></Suspense>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-2 text-muted">Lihat angka</summary>
        <table className="w-full tabular-nums">
          <caption className="sr-only">Pengeluaran per periode</caption>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.from} className="border-t border-line">
                <th scope="row" className="py-2 text-left font-normal">{bucket.title}</th>
                <td className="py-2 text-right font-medium">{formatRupiah(bucket.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}
