import { addDays } from './date'
import type { ReceiptItem } from './types'

/** Hasil tebakan dari teks nota. Yang tidak terbaca dibiarkan kosong, bukan dikarang. */
export interface ParsedReceipt {
  store?: string
  date?: string
  total?: number
  items: ReceiptItem[]
  /** Kunci ikon kategori, mis. 'food'. */
  category?: string
}

const TOTAL = /\bt[o0]ta[l1i]\b|jumlah (bayar|total)|\btagihan\b/i
const WEAK_TOTAL = /sub\s*-?t[o0]ta[l1i]|harga jual|t[o0]ta[l1i] (item|qty|barang|produk)|\bjumlah\b/i
const NOT_TOTAL = /disc|disk|hemat|potongan|voucher|poin|point|ppn|pajak|\btax\b|\bdpp\b/i
const CASH = /\b(tunai|cash|bayar|dibayar)\b/i
const CHANGE = /\b(kembali|kembalian|change)\b/i
const CARD = /\b(debit|kredit|credit|qris|gopay|ovo|dana|shopeepay|e-?money|flazz|non tunai)\b/i
const SUMMARY = [TOTAL, WEAK_TOTAL, CASH, CHANGE, CARD]
/** Baris kepala/kaki nota yang angkanya bukan harga. */
const META = /\b(telp?|tlp|phone|hp|wa|npwp|jl|jln|jalan|no|nota|struk|invoice|kasir|cashier|meja|table|order|tgl|tanggal|date|jam|trx|layanan|sms|kode|member|www|email|rt|rw|kec|kel|kota|kab)\b/i

// "25.000", "25,000.00", "25 .000", "7500". Titik/koma yang diikuti tiga angka adalah pemisah ribuan.
const MONEY = /(?:rp\s*\.?\s*)?((?<![\d.,])\d{1,3}(?:\s?[.,]\s?\d{3})+|(?<![\d.,])\d{3,7})(?:[.,]\d{2})?(?![\d.,]*\d|[a-z])/gi

const months = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des']
const monthAlias: Record<string, string> = { may: 'mei', aug: 'agu', agt: 'agu', oct: 'okt', dec: 'des' }
const DATES: [RegExp, (m: RegExpMatchArray) => [string, string, string]][] = [
  [/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/, (m) => [m[1]!, m[2]!, m[3]!]],
  [/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(20\d{2}|\d{2})\b/, (m) => [m[3]!, m[2]!, m[1]!]],
  [/\b(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](20\d{2}|\d{2})\b/i, (m) => {
    const name = m[2]!.toLowerCase()
    return [m[3]!, String(months.indexOf(monthAlias[name] ?? name) + 1), m[1]!]
  }],
]

function findDate(line: string, now: string): string | undefined {
  for (const [pattern, pick] of DATES) {
    const match = line.match(pattern)
    if (!match) continue
    const [y, m, d] = pick(match)
    const day = `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
    const real = new Date(`${day}T00:00:00Z`)
    // Tolak tanggal mustahil, masa depan, atau lebih dari setahun lalu: hampir pasti salah baca.
    if (!Number.isNaN(real.getTime()) && real.toISOString().slice(0, 10) === day && day <= now && day >= addDays(now, -366)) return day
  }
}

/** Huruf yang sering tertukar dengan angka, hanya di dalam gugus yang jelas-jelas angka. */
const fixDigits = (line: string) =>
  line.replace(/(?<![a-z])[\dOoIl|]+(?:[.,][\dOoIl|]{3})+(?![a-z])/gi, (token) => token.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1'))

const toNumber = (text: string) => Number(text.replace(/\D/g, ''))
const moneyIn = (line: string) => [...line.matchAll(MONEY)]
  .filter((m) => !/^0/.test(m[1]!))
  .map((m) => ({ value: toNumber(m[1]!), start: m.index, end: m.index + m[0].length }))
const lastMoney = (line: string) => moneyIn(line).at(-1)?.value
const tidy = (text: string) => text.replace(/^[^\p{L}\d]+|[^\p{L}\d)%]+$/gu, '').replace(/\s+/g, ' ').trim()
const letters = (text: string) => text.replace(/[^\p{L}]/gu, '').length

function parseItem(line: string, previousName: string): ReceiptItem | undefined {
  const found = moneyIn(line)
  const last = found.at(-1)
  // Harga harus di ujung kanan baris; sisa sampah OCR maksimal tiga karakter.
  if (!last || line.length - last.end > 3 || last.value < 100) return
  if (/-\s*(rp)?\s*$/i.test(line.slice(0, last.start)) && found.length === 1) return
  let qty = 1
  let name = line.slice(0, found[0]!.start)
  const unit = found.length > 1 ? found.at(-2)!.value : undefined
  const before = name.match(/^\s*(\d{1,3})\s*[xX*&]{0,2}\s+(?=\p{L})/u)
  const after = name.match(/(?:^|\s)(\d{1,3})\s*(?:pcs|bh|buah|pc)?\s*[xX*@&]{0,2}\s*(?:@|rp\.?)?\s*$/i)
  if (after) { qty = Number(after[1]); name = name.slice(0, after.index) }
  else if (before) { qty = Number(before[1]); name = name.slice(before[0].length) }
  // Bila ada harga satuan, perkalian lebih bisa dipercaya daripada jumlah yang terbaca.
  if (unit && last.value % unit === 0) qty = last.value / unit
  name = tidy(name)
  if (letters(name) < 2) name = previousName
  if (letters(name) < 2) return
  return { name: name.slice(0, 80), qty: qty >= 1 && qty <= 999 ? qty : 1, amount: last.value }
}

const stores: [RegExp, string, string][] = [
  [/indomaret|indomarco/i, 'Indomaret', 'shopping'], [/alfamart|sumber alfaria/i, 'Alfamart', 'shopping'],
  [/alfamidi/i, 'Alfamidi', 'shopping'], [/superindo|super indo/i, 'Superindo', 'shopping'],
  [/hypermart/i, 'Hypermart', 'shopping'], [/pertamina|spbu/i, 'Pertamina', 'transport'],
]
const hints: [string, RegExp][] = [
  ['health', /apotek|apotik|klinik|farma|obat|paracetamol|vitamin|tablet|kapsul/gi],
  ['transport', /bensin|pertalite|pertamax|solar|parkir|\btol\b|bengkel|\boli\b/gi],
  ['phone', /pulsa|paket data|kuota/gi],
  ['bill', /\bpln\b|listrik|pdam|token/gi],
  ['education', /fotokopi|foto ?copy|\bbuku\b|pulpen|\batk\b|gramedia|print/gi],
  ['fun', /bioskop|cinema|\bxxi\b|tiket|karaoke/gi],
  ['food', /warung|resto|rumah makan|\brm\b|cafe|kafe|kopi|coffee|bakery|nasi|ayam|\bmie?\b|bakso|soto|sate|es teh|\bes\b|jus|goreng|bakar|geprek|burger|pizza/gi],
  ['shopping', /toko|mart|swalayan|minimarket|sabun|shampo|detergen|tissue|baju|celana/gi],
]

function guessCategory(text: string): string | undefined {
  const scores = hints.map(([icon, pattern]) => ({ icon, score: (text.match(pattern) ?? []).length }))
  const best = scores.reduce((a, b) => (b.score > a.score ? b : a))
  return best.score ? best.icon : undefined
}

export function parseReceipt(text: string, now: string): ParsedReceipt {
  const lines = text.split(/\r?\n/).map((line) => fixDigits(line.trim())).filter(Boolean)
  const date = lines.map((line) => findDate(line, now)).find(Boolean)

  // Angka total kadang turun ke baris berikutnya.
  const amountAt = (i: number) => lastMoney(lines[i]!) ?? (lines[i + 1] && letters(lines[i + 1]!) <= 2 ? lastMoney(lines[i + 1]!) : undefined)
  const pick = (test: (line: string) => boolean) => lines.flatMap((line, i) => (test(line) ? [amountAt(i)] : [])).filter((v) => v !== undefined)
  const strong = pick((l) => TOTAL.test(l) && !WEAK_TOTAL.test(l) && !NOT_TOTAL.test(l))
  const weak = pick((l) => WEAK_TOTAL.test(l) && !NOT_TOTAL.test(l))
  const cash = pick((l) => CASH.test(l) && !TOTAL.test(l)).at(-1)
  const change = pick((l) => CHANGE.test(l)).at(-1)
  const card = pick((l) => CARD.test(l) && !TOTAL.test(l)).at(-1)

  const isSummary = (line: string) => SUMMARY.some((pattern) => pattern.test(line)) && (lastMoney(line) !== undefined || TOTAL.test(line))
  const firstSummary = lines.findIndex(isSummary)
  const items: ReceiptItem[] = []
  let pendingName = ''
  for (const line of firstSummary < 0 ? lines : lines.slice(0, firstSummary)) {
    const skip = META.test(line) || NOT_TOTAL.test(line) || findDate(line, now) || /\d{1,2}:\d{2}/.test(line)
    const item = skip ? undefined : parseItem(line, pendingName)
    if (item) items.push(item)
    pendingName = item || skip || moneyIn(line).length ? '' : tidy(line)
  }

  const sum = items.reduce((n, item) => n + item.amount, 0)
  const total = strong.at(-1) ?? (cash && change && cash > change ? cash - change : undefined) ?? card ?? weak.at(-1) ?? cash ?? (sum || undefined)

  const known = stores.find(([pattern]) => pattern.test(text))
  const headings = lines.slice(0, 6).filter((line) => !META.test(line) && !isSummary(line) && !moneyIn(line).length && letters(line) >= 4 && letters(line) / line.replace(/\s/g, '').length > 0.7)
  // Tepi meja atau lipatan kertas kadang terbaca sebagai huruf acak di atas nama toko.
  const heading = headings.find((line) => /warung|toko|resto|rumah makan|cafe|kafe|kedai|apotek|mart|swalayan|kopi|bakery/i.test(line)) ?? headings[0]
  const store = known?.[1] ?? (heading && tidy(heading).toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()).slice(0, 80))

  return { store, date, total, items, category: known?.[2] ?? guessCategory([store, ...items.map((i) => i.name)].join('\n')) }
}
