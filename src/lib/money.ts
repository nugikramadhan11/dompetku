/** Semua nominal adalah bilangan bulat Rupiah. Tidak ada desimal. */
export const MAX_AMOUNT = 1_000_000_000_000

const grouped = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 })

export function formatNumber(value: number): string {
  return grouped.format(value)
}

export function formatRupiah(value: number): string {
  return `${value < 0 ? '−' : ''}Rp${grouped.format(Math.abs(value))}`
}

/** Ringkas untuk sumbu grafik: 25 rb, 1,5 jt. */
export function formatCompact(value: number): string {
  if (value >= 1_000_000_000) return `${oneDecimal.format(value / 1_000_000_000)} M`
  if (value >= 1_000_000) return `${oneDecimal.format(value / 1_000_000)} jt`
  if (value >= 1_000) return `${oneDecimal.format(value / 1_000)} rb`
  return String(value)
}

/** Garis skala grafik dengan angka bulat yang enak dibaca (0, 10 rb, 20 rb, ...). */
export function niceTicks(max: number): number[] {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(max, 1)))
  const step = [0.25, 0.5, 1, 2, 2.5, 5].map((m) => m * magnitude).find((s) => s >= 1 && Number.isInteger(s) && max / s <= 4) ?? magnitude
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

/** Mengambil angka dari teks apa pun ("Rp25.000" -> 25000). Kosong -> 0. */
export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, '')
  return digits ? Math.min(Number(digits), MAX_AMOUNT) : 0
}
