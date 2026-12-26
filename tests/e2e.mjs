// Menjalankan aplikasi sungguhan di Chrome (ukuran HP) dengan database uji di memori.
// SHOTS=<folder> untuk menyimpan tangkapan layar. CHROME=<path> bila Chrome tidak di lokasi bawaan.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { startServer } from '../dev/server.mjs'

const backend = await startServer()
Object.assign(process.env, { DEMO_BACKEND: backend.url, VITE_SUPABASE_URL: '/supabase', VITE_SUPABASE_KEY: 'demo' })
const vite = await createServer({ server: { host: '127.0.0.1', port: 5199 }, logLevel: 'error' })
await vite.listen()
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const page = await browser.newPage()
page.setDefaultTimeout(8000)
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const problems = []
page.on('pageerror', (e) => problems.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('400')) problems.push(m.text()) })

const base = vite.resolvedUrls.local[0].replace(/\/$/, '')
const shot = async (name) => {
  if (!process.env.SHOTS) return
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` })
}
const button = (name, scope = '') => page.locator(`${scope} ::-p-aria([name="${name}"][role="button"])`)
const sees = (text) => page.waitForFunction((t) => document.body.innerText.includes(t), {}, text)
const closed = () => page.waitForFunction(() => !document.querySelector('dialog'))
const fill = (label, value) => page.locator(`::-p-aria([name="${label}"][role="textbox"])`).fill(value)
const noOverflow = async (where) => assert.equal(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)), page.viewport().width, `meluber: ${where}`)

try {
  await page.goto(base)
  await button('Buat akun').click()
  await page.locator('input[type=email]').fill('a@example.com')
  await page.locator('input[type=password]').fill('rahasia-123')
  await shot('0-daftar')
  await button('Daftar').click()
  await sees('Cocokkan saldo awal')
  await shot('1-saldo-awal')
  await button('Mulai').click()
  await sees('Rp4.700.000'); await sees('Rp700.000')

  // Pengeluaran harian hanya mengurangi uang jajan; ketuk ganda tidak mencatat dua kali.
  await button('Catat transaksi').click()
  await fill('Nominal', '25000')
  await button('Makan & Minum').click()
  await sees('Rp675.000')
  await shot('2-form')
  await page.evaluate(() => { const b = document.querySelector('dialog button[type=submit]'); b.click(); b.click() })
  await closed()
  await sees('Rp675.000'); await sees('Rp4.000.000')
  assert.equal((await backend.db.query(`select count(*)::int n from transactions where type = 'expense'`)).rows[0].n, 1)

  // Kancing dompet menyembunyikan saldo dan pilihannya diingat.
  await button('Sembunyikan saldo').click()
  await page.waitForFunction(() => !document.body.innerText.includes('Rp4.000.000 ') && document.body.innerText.includes('Rp•••••'))
  await page.reload()
  await sees('Rp•••••')
  await shot('14-tersembunyi')
  await button('Sembunyikan saldo').click()
  await sees('Rp675.000')

  // Transfer tabungan -> uang jajan: total tetap.
  await button('Transfer').click()
  await fill('Nominal', '100000')
  await button('Simpan').click()
  await closed()
  await sees('Rp775.000'); await sees('Rp3.900.000'); await sees('Rp4.675.000')

  // Edit transaksi lama.
  await page.locator('::-p-xpath(//button[contains(., "Makan & Minum")])').click()
  await fill('Nominal', '40000')
  await button('Simpan').click()
  await closed()
  await sees('Rp760.000')

  // Saldo tidak cukup ditolak database.
  await button('Keluar').click()
  await fill('Nominal', '9000000')
  await button('Belanja').click()
  await button('Simpan').click()
  await sees('Saldo Uang Jajan tidak cukup')
  await shot('3-ditolak')
  await button('Tutup').click()
  await closed()

  // Isi contoh untuk melihat grafik.
  const uid = (await backend.db.query('select id from auth.users')).rows[0].id
  await backend.db.query(`insert into transactions (user_id, type, amount, wallet_id, category_id, name, occurred_on)
    select $1, 'expense', 12000 + (n * 7919 % 38) * 1000, w.id, c.id, c.name, current_date - (n * 3 % 60)
    from generate_series(1, 45) n
    join wallets w on w.user_id = $1 and w.kind = case when n % 5 = 0 then 'daily' else 'savings' end
    join categories c on c.user_id = $1 and c.type = 'expense' and c.sort_order = 1 + n % 6`, [uid])

  for (const [path, text, name] of [['/', 'Transaksi terbaru', '4-beranda'], ['/dompet', 'Total aset', '5-dompet'], ['/tabungan', 'Riwayat tabungan', '6-tabungan'], ['/analisis', 'Per kategori', '7-analisis'], ['/riwayat', 'Muat lebih banyak', '8-riwayat'], ['/pengaturan', 'Diubah: Makan & Minum', '9-pengaturan']]) {
    await page.goto(base + path)
    await sees(text)
    await noOverflow(path)
    await shot(name)
  }

  // Target tabungan.
  await page.goto(`${base}/tabungan`)
  await sees('−Rp100.000')
  await button('Target baru').click()
  await page.locator('dialog input[maxlength="60"]').fill('Laptop baru')
  await fill('Jumlah yang ingin dicapai', '8000000')
  await button('Simpan').click()
  await closed()
  await sees('dari Rp8.000.000')
  await shot('10-target')

  // Filter, muat berikutnya, lalu hapus.
  await page.goto(`${base}/riwayat`)
  await button('Muat lebih banyak').click()
  await page.waitForFunction(() => document.querySelectorAll('main li').length === 49)
  await page.locator('[aria-controls=filters]').click()
  await page.select('#filters select', 'transfer')
  await page.waitForFunction(() => document.querySelectorAll('main li').length === 1)
  await shot('11-filter'); await noOverflow('filter')
  await page.locator('main li button').click()
  await button('Hapus').click()
  await button('Yakin hapus?').click()
  await closed()
  await sees('Tidak ada transaksi yang cocok')

  // Angka di layar sama dengan hitungan database, dan sesi bertahan setelah dibuka ulang.
  await page.goto(base)
  const { rows } = await backend.db.query('select sum(balance)::bigint as total from wallet_balances')
  await sees(`Rp${new Intl.NumberFormat('id-ID').format(rows[0].total)}`)
  await page.setViewport({ width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  for (const path of ['/', '/dompet', '/tabungan', '/analisis', '/riwayat']) { await page.goto(base + path); await sees('Beranda'); await new Promise((r) => setTimeout(r, 400)); await noOverflow(`320px ${path}`) }
  await page.goto(base); await sees('Transaksi terbaru'); await shot('12-kecil')
  await page.setViewport({ width: 1280, height: 860 })
  await page.goto(base); await sees('Transaksi terbaru'); await shot('13-desktop')
  assert.deepEqual(problems, [])
  console.log('E2E lulus')
} catch (error) {
  await shot('gagal')
  console.error(error, '\nmasalah konsol:', problems, '\nlayar:', await page.evaluate(() => document.body.innerText.slice(0, 1500)))
  process.exitCode = 1
} finally {
  await browser.close(); await vite.close(); await backend.close()
}
