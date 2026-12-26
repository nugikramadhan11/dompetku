import { describe, expect, it } from 'vitest'
import { averagePerDay, buildBuckets, fillBuckets } from '../src/lib/analytics'
import { addDays, daysInclusive, startOfMonth, startOfWeek, today } from '../src/lib/date'
import { errorMessage } from '../src/lib/errors'
import { allocateGoals, previewBalance } from '../src/lib/ledger'
import { formatCompact, formatRupiah, niceTicks, parseAmount } from '../src/lib/money'
import { greeting, spendingNote } from '../src/lib/personal'
import type { Goal, TxInput, Wallet } from '../src/lib/types'

const tx = (over: Partial<TxInput>): TxInput => ({
  type: 'expense', amount: 0, wallet_id: 'd', to_wallet_id: null, category_id: 'c', name: 'x', description: '', occurred_on: '2026-01-01', ...over,
})
const daily: Wallet = { id: 'd', kind: 'daily', name: 'Uang Jajan', balance: 700_000 }
const savings: Wallet = { id: 's', kind: 'savings', name: 'Tabungan', balance: 4_000_000 }

describe('uang', () => {
  it('memakai format Indonesia', () => {
    expect(formatRupiah(4_700_000)).toBe('Rp4.700.000')
    expect(formatRupiah(-25_000)).toBe('−Rp25.000')
    expect(formatCompact(1_500_000)).toBe('1,5 jt')
  })
  it('skala grafik memakai angka bulat dan selalu memuat nilai tertinggi', () => {
    expect(niceTicks(25_000)).toEqual([0, 10_000, 20_000, 30_000])
    for (const max of [1, 3, 9, 10, 999, 40_001, 99_999, 1_234_567]) {
      expect(niceTicks(max).at(-1)).toBeGreaterThanOrEqual(max)
      expect(niceTicks(max).length).toBeLessThanOrEqual(6)
    }
  })
  it('membaca angka dari teks', () => {
    expect(parseAmount('Rp25.000')).toBe(25_000)
    expect(parseAmount('')).toBe(0)
  })
})

describe('tanggal', () => {
  it('memakai tanggal lokal, bukan UTC', () => expect(today(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05'))
  it('menangani batas bulan, tahun, dan kabisat', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(startOfMonth('2026-01-15', -1)).toBe('2025-12-01')
    expect(daysInclusive('2026-02-27', '2026-03-01')).toBe(3)
  })
  it('memulai minggu di hari Senin', () => {
    expect(startOfWeek('2026-12-27')).toBe('2026-12-21')
    expect(startOfWeek('2026-12-21')).toBe('2026-12-21')
  })
})

describe('pratinjau saldo', () => {
  it('pengeluaran harian tidak menyentuh tabungan', () => {
    const next = tx({ amount: 25_000 })
    expect(previewBalance(daily, next)).toBe(675_000)
    expect(previewBalance(savings, next)).toBe(4_000_000)
  })
  it('membatalkan efek lama saat mengedit', () => {
    const after = { ...daily, balance: 675_000 }
    expect(previewBalance(after, tx({ amount: 40_000 }), tx({ amount: 25_000 }))).toBe(660_000)
    expect(previewBalance(after, tx({ amount: 25_000, wallet_id: 's' }), tx({ amount: 25_000 }))).toBe(700_000)
  })
  it('transfer memindahkan tanpa mengubah total', () => {
    const move = tx({ type: 'transfer', amount: 100_000, wallet_id: 's', to_wallet_id: 'd', category_id: null })
    expect(previewBalance(savings, move)).toBe(3_900_000)
    expect(previewBalance(daily, move)).toBe(800_000)
  })
})

describe('analitik', () => {
  it('tidak ada hari yang hilang atau dobel di setiap periode', () => {
    for (const now of ['2026-12-27', '2026-03-31', '2027-01-01', '2028-02-29']) {
      for (const period of ['day', 'week', 'month'] as const) {
        const buckets = buildBuckets(period, now)
        expect(buckets.at(-1)!.to).toBe(now)
        buckets.slice(1).forEach((b, i) => expect(b.from).toBe(addDays(buckets[i]!.to, 1)))
        const from = buckets[0]!.from
        const totals = Array.from({ length: daysInclusive(from, now) }, (_, i) => ({ day: addDays(from, i), income: 0, expense: i + 1 }))
        const sum = fillBuckets(buckets, totals).reduce((s, b) => s + b.expense, 0)
        expect(sum).toBe(totals.reduce((s, t) => s + t.expense, 0))
      }
    }
  })
  it('rata-rata hanya membagi hari sejak pencatatan dimulai', () => {
    expect(averagePerDay(90_000, '2026-01-01', '2026-01-30', '2026-01-28')).toBe(30_000)
    expect(averagePerDay(90_000, '2026-01-01', '2026-01-30', '2025-01-01')).toBe(3_000)
  })
})

it('target tabungan tidak menghitung uang yang sama dua kali', () => {
  const goal = (id: string, target_amount: number): Goal => ({ id, name: id, target_amount, target_date: null, created_at: '' })
  expect(allocateGoals([goal('a', 3_000_000), goal('b', 2_000_000), goal('c', 1)], 4_000_000).map((g) => [g.filled, g.percent]))
    .toEqual([[3_000_000, 100], [1_000_000, 50], [0, 0]])
})

it('menerjemahkan error saldo', () => {
  expect(errorMessage({ message: 'INSUFFICIENT_BALANCE:daily' })).toContain('Saldo Uang Jajan tidak cukup')
})

describe('sapaan', () => {
  it('mengikuti jam', () => {
    expect([3, 4, 11, 15, 18].map(greeting)).toEqual(['Selamat malam', 'Selamat pagi', 'Selamat siang', 'Selamat sore', 'Selamat malam'])
  })
  it('membandingkan hari ini dengan rata-rata hari sebelumnya saja', () => {
    const day = (d: string, expense: number) => ({ day: d, income: 0, expense })
    const before = [day('2026-01-08', 30_000), day('2026-01-09', 10_000)]
    expect(spendingNote([...before, day('2026-01-10', 15_000)], '2026-01-10', '2026-01-08')).toBe('Hari ini keluar Rp15.000, di bawah biasanya Rp20.000.')
    expect(spendingNote([...before, day('2026-01-10', 50_000)], '2026-01-10', '2026-01-08')).toContain('di atas biasanya Rp20.000')
    expect(spendingNote(before, '2026-01-10', '2026-01-08')).toBe('Belum ada pengeluaran hari ini. Biasanya Rp20.000 sehari.')
    expect(spendingNote([day('2026-01-10', 5_000)], '2026-01-10', '2026-01-10')).toBe('Hari ini keluar Rp5.000.')
  })
})
