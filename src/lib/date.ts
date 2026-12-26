/** Tanggal kalender disimpan sebagai teks 'YYYY-MM-DD' agar bebas masalah zona waktu. */
const pad = (n: number) => String(n).padStart(2, '0')

export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function toUtc(day: string): Date {
  return new Date(`${day}T00:00:00Z`)
}

export function addDays(day: string, amount: number): string {
  const date = toUtc(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function startOfMonth(day: string, offset = 0): string {
  const date = toUtc(day)
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)).toISOString().slice(0, 10)
}

/** Minggu dimulai hari Senin. */
export function startOfWeek(day: string): string {
  return addDays(day, -((toUtc(day).getUTCDay() + 6) % 7))
}

/** Jumlah hari dari `from` sampai `to`, keduanya ikut dihitung. */
export function daysInclusive(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000) + 1
}

export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(toUtc(day))
}

export function formatDayHeading(day: string, now = today()): string {
  if (day === now) return 'Hari ini'
  if (day === addDays(now, -1)) return 'Kemarin'
  return formatDay(day, {
    weekday: 'long', day: 'numeric', month: 'long',
    year: day.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric',
  })
}
