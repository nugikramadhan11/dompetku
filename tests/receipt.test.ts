import { describe, expect, it } from 'vitest'
import { parseReceipt } from '../src/lib/receipt'

const NOW = '2026-06-20'
const parse = (text: string) => parseReceipt(text, NOW)

describe('baca nota', () => {
  it('struk minimarket: total bukan uang tunai atau kembalian', () => {
    const r = parse(`INDOMARET
PT INDOMARCO PRISMATAMA
JL. RAYA NGINDEN NO 12345 SURABAYA
NPWP 01.337.994.6-092.000
18.06.26-14:05 2.1.24 512345
INDOMIE GORENG 85G   5   3,100   15,500
AQUA 600ML 2 3,500 7,000
DISKON -1,000
HARGA JUAL : 22,500
ANDA HEMAT 1,000
TOTAL : 21,500
TUNAI : 50,000
KEMBALI : 28,500
LAYANAN KONSUMEN SMS 0811 1500 280`)
    expect(r).toMatchObject({ store: 'Indomaret', date: '2026-06-18', total: 21_500, category: 'shopping' })
    expect(r.items).toEqual([{ name: 'INDOMIE GORENG 85G', qty: 5, amount: 15_500 }, { name: 'AQUA 600ML', qty: 2, amount: 7_000 }])
  })
  it('nota warung dengan jumlah di depan dan nama bulan', () => {
    const r = parse(`WARUNG MAKAN BU SRI
Telp 081234567890
12 Juni 2026
2x Nasi Goreng      Rp 30.000
1 Es Teh Manis      Rp 5.000
Sub Total           Rp 35.000
Total Bayar         Rp 35.000`)
    expect(r).toMatchObject({ store: 'Warung Makan Bu Sri', date: '2026-06-12', total: 35_000, category: 'food' })
    expect(r.items.map((i) => [i.name, i.qty, i.amount])).toEqual([['Nasi Goreng', 2, 30_000], ['Es Teh Manis', 1, 5_000]])
  })
  it('nama barang dan harga di baris terpisah, desimal ,00', () => {
    const r = parse(`TOKO MAJU JAYA\n05/06/2026 10:22\nSabun Cuci Piring\n3 x 12.000,00 36.000,00\nTOTAL\n36.000,00`)
    expect(r).toMatchObject({ date: '2026-06-05', total: 36_000 })
    expect(r.items).toEqual([{ name: 'Sabun Cuci Piring', qty: 3, amount: 36_000 }])
  })
  it('tahan terhadap tanda kali yang salah baca dan huruf acak di atas nama toko', () => {
    const r = parse('SANGE AKAN\nWARUNG BU SRI\nEs Teh      2 & 4.000        8.000\nKerupuk     1 xx 5.000        5.000 |\nTOTAL   Rp 13.000')
    expect(r.store).toBe('Warung Bu Sri')
    expect(r.items).toEqual([{ name: 'Es Teh', qty: 2, amount: 8_000 }, { name: 'Kerupuk', qty: 1, amount: 5_000 }])
  })
  it('memperbaiki huruf O yang terbaca di dalam angka', () => {
    expect(parse('Kopi Susu 18.OOO\nT0TAL 18.OOO').total).toBe(18_000)
  })
  it('total yang hilang dihitung dari tunai dikurangi kembalian', () => {
    expect(parse('Kopi 18.000\nTunai 20.000\nKembali 2.000').total).toBe(18_000)
  })
  it('tidak mengarang: tanggal masa depan, tanggal mustahil, dan teks kosong', () => {
    expect(parse('25/12/2026\nKopi 18.000').date).toBeUndefined()
    expect(parse('31/02/2026\nKopi 18.000').date).toBeUndefined()
    expect(parse('~~ ..')).toEqual({ store: undefined, date: undefined, total: undefined, items: [], category: undefined })
  })
})
