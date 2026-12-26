import { averagePerDay, sumRange } from './analytics'
import { addDays } from './date'
import { formatRupiah } from './money'
import type { DailyTotal } from './types'

/** Ganti di sini bila ingin dipanggil dengan nama lain. Nama aplikasi di HP ada di public/manifest.webmanifest. */
export const OWNER = 'Nugie'
export const APP_NAME = `Dompet ${OWNER}`

/** Berapa hari ke belakang yang dianggap "biasanya". */
export const HABIT_DAYS = 30

export function greeting(hour = new Date().getHours()): string {
  if (hour >= 4 && hour < 11) return 'Selamat pagi'
  if (hour >= 11 && hour < 15) return 'Selamat siang'
  if (hour >= 15 && hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}

/** Membandingkan pengeluaran hari ini dengan rata-rata harian sebelumnya (hari ini tidak ikut dirata-rata). */
export function spendingNote(totals: DailyTotal[], now: string, firstRecord: string | null): string {
  const spent = sumRange(totals, now, now).expense
  const from = addDays(now, -HABIT_DAYS)
  const yesterday = addDays(now, -1)
  const usual = firstRecord && firstRecord < now
    ? averagePerDay(sumRange(totals, from, yesterday).expense, from, yesterday, firstRecord)
    : 0

  if (!spent) return `Belum ada pengeluaran hari ini.${usual ? ` Biasanya ${formatRupiah(usual)} sehari.` : ''}`
  const today = `Hari ini keluar ${formatRupiah(spent)}`
  if (!usual) return `${today}.`
  if (spent === usual) return `${today}, sama seperti biasanya.`
  return `${today}, ${spent < usual ? 'di bawah' : 'di atas'} biasanya ${formatRupiah(usual)}.`
}
