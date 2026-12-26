import { addDays, daysInclusive, formatDay, startOfMonth, startOfWeek } from './date'
import type { DailyTotal } from './types'

export type Period = 'day' | 'week' | 'month'

export interface Bucket {
  from: string
  to: string
  label: string
  title: string
  expense: number
}

const short = { day: 'numeric', month: 'short' } as const

/** Rentang waktu grafik: 14 hari, 8 minggu, atau 6 bulan terakhir. */
export function buildBuckets(period: Period, now: string): Bucket[] {
  if (period === 'day') return dayBuckets(now, 14)
  if (period === 'week') {
    return Array.from({ length: 8 }, (_, i) => {
      const from = addDays(startOfWeek(now), (i - 7) * 7)
      const to = i === 7 ? now : addDays(from, 6)
      return { from, to, label: formatDay(from, short), title: `${formatDay(from, short)} – ${formatDay(to, short)}`, expense: 0 }
    })
  }
  return Array.from({ length: 6 }, (_, i) => {
    const from = startOfMonth(now, i - 5)
    const to = i === 5 ? now : addDays(startOfMonth(now, i - 4), -1)
    return { from, to, label: formatDay(from, { month: 'short' }), title: formatDay(from, { month: 'long', year: 'numeric' }), expense: 0 }
  })
}

export function dayBuckets(now: string, count: number): Bucket[] {
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(now, i - count + 1)
    return {
      from: day, to: day, expense: 0,
      label: count <= 7 ? formatDay(day, { weekday: 'short' }) : formatDay(day, { day: 'numeric' }),
      title: formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' }),
    }
  })
}

export function sumRange(totals: DailyTotal[], from: string, to: string): { income: number; expense: number } {
  let income = 0
  let expense = 0
  for (const row of totals) {
    if (row.day < from || row.day > to) continue
    income += row.income
    expense += row.expense
  }
  return { income, expense }
}

export function fillBuckets(buckets: Bucket[], totals: DailyTotal[]): Bucket[] {
  return buckets.map((bucket) => ({ ...bucket, expense: sumRange(totals, bucket.from, bucket.to).expense }))
}

/** Hari sebelum pencatatan dimulai tidak ikut membagi, supaya rata-rata tidak terlihat terlalu kecil. */
export function averagePerDay(expense: number, from: string, to: string, firstRecord: string | null): number {
  const start = firstRecord && firstRecord > from ? firstRecord : from
  return Math.round(expense / Math.max(daysInclusive(start, to), 1))
}
