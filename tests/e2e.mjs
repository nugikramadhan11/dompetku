// Menjalankan hasil build sungguhan di Chrome (ukuran HP) dengan database uji di memori.
// Setiap skenario memakai akun sendiri dan berjalan bersamaan. `npm run test:e2e -- nota offline` untuk sebagian saja.
// SHOTS=<folder> untuk menyimpan tangkapan layar. CHROME=<path> bila Chrome tidak di lokasi bawaan.
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { build, preview } from 'vite'
import { startServer } from '../dev/server.mjs'
import { receiptImage } from './receipt-image.mjs'

Object.assign(process.env, { VITE_SUPABASE_URL: '/supabase', VITE_SUPABASE_KEY: 'demo' })
const temp = await mkdtemp(join(tmpdir(), 'dompet-e2e-'))
const outDir = join(temp, 'dist')
await build({ build: { outDir }, logLevel: 'error' })
// Pengaman: pengujian tidak boleh menyentuh proyek Supabase asli dari .env.local.
for (const file of await readdir(join(outDir, 'assets'))) {
  if (/^index.*js$/.test(file)) assert.ok(!/https:\/\/[a-z0-9]{20}\.supabase\.co/.test(await readFile(join(outDir, 'assets', file), 'utf8')), 'build memakai Supabase asli')
}

const servePages = (backend, port) => preview({
  logLevel: 'error', build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: port !== 0, proxy: { '/supabase': { target: backend.url, rewrite: (path) => path.replace(/^\/supabase/, '') } } },
})
const address = (server) => `http://127.0.0.1:${server.httpServer.address().port}`

const backend = await startServer()
const server = await servePages(backend, 0)
const base = address(server)
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })

const userId = async (email, db = backend.db) => (await db.query('select id from auth.users where email = $1', [email])).rows[0].id
const expenses = async (email, db = backend.db) =>
  (await db.query(`select count(*)::int n from transactions where type = 'expense' and user_id = $1`, [await userId(email, db)])).rows[0].n
/** Isi contoh supaya grafik dan daftar panjang bisa diperiksa. */
const seed = async (email) => backend.db.query(`insert into transactions (user_id, type, amount, wallet_id, category_id, name, occurred_on)
    select $1, 'expense', 12000 + (n * 7919 % 38) * 1000, w.id, c.id, c.name, current_date - (n * 3 % 60)
    from generate_series(1, 45) n
    join wallets w on w.user_id = $1 and w.kind = case when n % 5 = 0 then 'daily' else 'savings' end
    join categories c on c.user_id = $1 and c.type = 'expense' and c.sort_order = 1 + n % 6`, [await userId(email)])

/** Tab baru dengan penyimpanan terpisah, sudah terdaftar dan bersaldo awal. */
async function open(name, home = base) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const problems = []
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error' && !/400|ERR_|Estimating resolution/.test(m.text())) problems.push(m.text()) })
  const shot = async (file, wait = 500) => {
    if (!process.env.SHOTS) return
    await new Promise((r) => setTimeout(r, wait))
    await page.screenshot({ path: `${process.env.SHOTS}/${file}.png` })
  }
  const t = {
    page, context, problems, shot, email: `${name}@example.com`,
    button: (label, scope = '') => page.locator(`${scope} ::-p-aria([name="${label}"][role="button"])`),
    sees: (text) => page.waitForFunction((x) => document.body.innerText.includes(x), {}, text),
    closed: () => page.waitForFunction(() => !document.querySelector('dialog')),
    fill: (label, value) => page.locator(`::-p-aria([name="${label}"][role="textbox"])`).fill(value),
    noOverflow: async (where) => assert.equal(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)), page.viewport().width, `meluber: ${where}`),
  }
  await page.goto(home)
  await t.button('Buat akun').click()
  await page.locator('input[type=email]').fill(t.email)
  await page.locator('input[type=password]').fill('rahasia-123')
  await shot(`${name}-0-daftar`)
  await t.button('Daftar').click()
  await t.sees('Cocokkan saldo awal')
  await shot(`${name}-1-saldo-awal`)
  await t.button('Mulai').click()
  await t.sees('Rp4.700.000'); await t.sees('Rp700.000')
  return t
}

const scenarios = {
async utama({ page, button, sees, closed, fill, shot, noOverflow, email }) {
  // Pengeluaran harian hanya mengurangi uang jajan; ketuk ganda tidak mencatat dua kali.
  await button('Catat transaksi').click()
  await fill('Nominal', '25000')
  await button('Makan & Minum').click()
  await sees('Rp675.000')
  await shot('2-form')
  await page.evaluate(() => { const b = document.querySelector('dialog button[type=submit]'); b.click(); b.click() })
  await closed()
  await sees('Rp675.000'); await sees('Rp4.000.000')
  assert.equal(await expenses(email), 1)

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

  await seed(email)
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

},

async layar({ page, sees, shot, noOverflow, email }) {
  await seed(email)
  // Angka di layar sama dengan hitungan database, dan sesi bertahan setelah dibuka ulang.
  await page.goto(base)
  const { rows } = await backend.db.query('select sum(balance)::bigint as total from wallet_balances where user_id = $1', [await userId(email)])
  await sees(`Rp${new Intl.NumberFormat('id-ID').format(rows[0].total)}`)
  await page.setViewport({ width: 320, height: 640, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  for (const path of ['/', '/dompet', '/tabungan', '/analisis', '/riwayat']) { await page.goto(base + path); await sees('Beranda'); await new Promise((r) => setTimeout(r, 400)); await noOverflow(`320px ${path}`) }
  await page.goto(base); await sees('Transaksi terbaru'); await shot('12-kecil')
  await page.setViewport({ width: 1280, height: 860 })
  await page.goto(base); await sees('Transaksi terbaru'); await shot('13-desktop')
},

async nota({ page, button, sees, closed, fill, shot, noOverflow, email }) {
  const receipts = async () => (await backend.db.query('select r.*, t.amount, t.name from receipts r join transactions t on t.id = r.transaction_id where r.user_id = $1', [await userId(email)])).rows
  const photos = async () => (await backend.db.query(`select name, length(data) as size from storage.objects where name like $1`, [`${await userId(email)}/%`])).rows
  const file = join(temp, 'nota.jpg')
  const today = await receiptImage(browser, file)

  await button('Catat transaksi').click()
  await (await page.waitForSelector('dialog input[type=file]:not([capture])')).uploadFile(file)
  await sees('Membaca nota')
  await shot('nota-1-membaca', 300)
  await page.waitForFunction(() => /Sudah diisi dari nota|tidak terbaca|kesalahan/.test(document.body.innerText), { timeout: 45000 })
  await shot('nota-2-hasil')
  const value = (label) => page.$eval(`::-p-aria([name="${label}"][role="textbox"])`, (e) => e.value)
  assert.equal(await value('Nominal'), '43.000')
  assert.equal(await page.$eval('dialog input[type=date]', (e) => e.value), today)
  assert.equal(await page.$eval('dialog input[placeholder="Makan & Minum"]', (e) => e.value), 'Warung Bu Sri')
  assert.equal(await value('Nama barang 1'), 'Nasi Goreng'); assert.equal(await value('Harga barang 1'), '30.000')
  await noOverflow('formulir nota')
  await fill('Nama barang 2', 'Es teh manis')
  await button('Simpan').click()
  await closed()
  await sees('Rp657.000')
  const [saved] = await receipts()
  assert.equal(saved.amount, 43000)
  assert.deepEqual(saved.items[1], { name: 'Es teh manis', qty: 2, amount: 8000 })
  assert.equal((await photos()).length, 1)
  assert.ok((await photos())[0].size < 600_000, 'foto terlalu besar')

  // Dibuka lagi: foto dan rincian tampil, lalu hapus transaksi ikut membuang fotonya.
  await page.waitForSelector('[aria-label="Ada nota"]')
  await page.locator('::-p-xpath(//main//button[contains(., "Warung Bu Sri")])').click()
  await button('Besarkan foto nota').click()
  await page.waitForFunction(() => document.querySelector('dialog img')?.naturalWidth > 0)
  await page.$eval('section[aria-label=Nota]', (e) => e.scrollIntoView())
  await shot('nota-3-dibuka')
  await button('Hapus').click(); await button('Yakin hapus?').click()
  await closed(); await sees('Rp700.000')
  assert.deepEqual([(await receipts()).length, (await photos()).length], [0, 0])
},

async gerak({ page, button, sees, shot }) {
  const motion = () => page.evaluate(() => document.documentElement.dataset.motion)
  // Memotret di tengah gerak: animasi dijeda supaya hasilnya pasti.
  const go = async (act, expected, text, name) => {
    await page.evaluate(() => {
      window.seen = null
      const start = document.startViewTransition.bind(document)
      document.startViewTransition = (arg) => {
        document.startViewTransition = start
        const transition = start(arg)
        transition.ready.then(() => {
          const running = document.getAnimations().filter((a) => a.effect.pseudoElement?.startsWith('::view-transition'))
          running.forEach((a) => { a.pause(); a.currentTime = 70 })
          window.seen = running.map((a) => `${a.effect.pseudoElement}:${a.animationName}`)
          window.resume = () => running.forEach((a) => a.finish())
        })
        return transition
      }
    })
    await act()
    await page.waitForFunction(() => window.seen)
    assert.equal(await motion(), expected)
    const seen = await page.evaluate(() => window.seen)
    const names = { next: 'from-right', prev: 'from-left', push: 'recede', pop: 'unrecede' }
    assert.ok(seen.some((s) => s.includes('(root)') && s.endsWith(names[expected])), `${expected}: ${seen}`)
    await shot(name, 50)
    await page.evaluate(() => window.resume())
    await sees(text)
  }
  const tab = (label) => () => page.evaluate((l) => [...document.querySelectorAll('.bottom-nav a')].find((a) => a.innerText.trim() === l).click(), label)
  await go(tab('Dompet'), 'next', 'Total aset', 'gerak-1-maju')
  await go(tab('Riwayat'), 'prev', 'Riwayat', 'gerak-2-mundur')
  await go(tab('Beranda'), 'prev', 'Transaksi terbaru', 'gerak-3-beranda')
  await go(() => page.evaluate(() => document.querySelector('a[aria-label=Pengaturan]').click()), 'push', 'Jejak perubahan', 'gerak-4-masuk')
  await go(() => page.evaluate(() => history.back()), 'pop', 'Transaksi terbaru', 'gerak-5-kembali')
},
}

/** Skenario dengan server sendiri, karena di tengah jalan server itu benar-benar dimatikan. */
const ownServer = (name, work) => async () => {
  const own = await startServer()
  let pages = await servePages(own, 0)
  const port = pages.httpServer.address().port
  const t = await open(name, address(pages))
  const { page } = t
  const stop = async () => { await page.setOfflineMode(true); pages.httpServer.closeAllConnections(); await pages.close() }
  const resume = async () => { pages = await servePages(own, port); await page.setOfflineMode(false) }
  try {
    await page.evaluate(() => navigator.serviceWorker.ready)
    await new Promise((r) => setTimeout(r, 1200)) // cache data ditulis paling sering sekali per detik
    await work({ ...t, own, stop, resume })
  } catch (error) {
    throw await describe(error, t)
  } finally {
    await t.context.close(); await pages.close().catch(() => undefined); await own.close()
  }
}

const offline = {
offline: ownServer('offline', async ({ page, button, sees, closed, fill, shot, email, own, stop, resume }) => {
    const spend = async (amount) => {
      await button('Catat transaksi').click()
      await fill('Nominal', String(amount)); await button('Belanja').click(); await button('Simpan').click()
    }
    await stop()

    // Aplikasi dibuka ulang tanpa internet, dengan token yang sudah kedaluwarsa.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), expires_at: 1 }))
    })
    await page.reload()
    await sees('Rp700.000'); await sees('Offline')
    await spend(50000)
    await closed(); await sees('Menunggu terkirim'); await sees('Rp650.000'); await sees('1 menunggu terkirim')
    await shot('offline-1-antre')
    // Saldo kurang tetap ditolak, dihitung dengan transaksi yang masih antre.
    await spend(660000)
    await sees('Saldo Uang Jajan tidak cukup')
    await button('Tutup').click(); await closed()
    await spend(600000)
    await closed(); await sees('Rp50.000')
    assert.equal(await expenses(email, own.db), 0)

    // Perangkat lain memakai uangnya duluan: yang kedua ditolak server, tidak hilang diam-diam.
    const uid = await userId(email, own.db)
    await own.db.query(`insert into transactions (user_id, type, amount, wallet_id, category_id, name, occurred_on)
      select $1, 'expense', 100000, w.id, c.id, 'HP lain', current_date - 1 from wallets w, categories c
      where w.user_id = $1 and w.kind = 'daily' and c.user_id = $1 and c.name = 'Lainnya' and c.type = 'expense'`, [uid])
    await resume()
    await sees('Saldo Uang Jajan tidak cukup'); await sees('Rp550.000')
    await shot('offline-3-ditolak')
    assert.equal(await expenses(email, own.db), 2)
    await button('Hapus Belanja').click(); await button('Yakin hapus Belanja?').click()
    await page.waitForFunction(() => !document.body.innerText.includes('Menunggu terkirim'))
    await page.reload(); await sees('Rp550.000')
    assert.equal(await expenses(email, own.db), 2)
}),

'nota-offline': ownServer('nota-offline', async ({ page, button, sees, closed, shot, email, own, stop, resume }) => {
    const file = join(temp, 'nota-offline.jpg')
    await receiptImage(browser, file)
    // Pembaca nota terunduh sendiri di belakang layar, tanpa pernah dipakai saat online.
    await page.waitForFunction(async () => (await (await caches.open('dompet-pembaca-nota')).keys()).length === 3, { timeout: 30000, polling: 300 })
    await stop()
    await page.reload(); await sees('Offline')
    await button('Catat transaksi').click()
    await (await page.waitForSelector('dialog input[type=file]:not([capture])')).uploadFile(file)
    await page.waitForFunction(() => /Sudah diisi dari nota|tidak terbaca|belum selesai|kesalahan/.test(document.body.innerText), { timeout: 45000 })
    await sees('Sudah diisi dari nota')
    await button('Simpan').click(); await closed()
    await sees('Menunggu terkirim'); await sees('Rp657.000')
    await shot('nota-offline-antre')
    // Ditutup dan dibuka lagi: antrean dan fotonya tetap ada.
    await page.reload(); await sees('Menunggu terkirim')
    assert.equal(await expenses(email, own.db), 0)
    await resume()
    await page.waitForFunction(() => !document.body.innerText.includes('Menunggu terkirim'))
    await sees('Rp657.000')
    const { rows } = await own.db.query('select r.items, t.amount, length(o.data) as size from receipts r join transactions t on t.id = r.transaction_id join storage.objects o on o.name = r.photo_path')
    assert.equal(rows.length, 1); assert.equal(rows[0].amount, 43000); assert.equal(rows[0].items.length, 3); assert.ok(rows[0].size > 10_000)
}),
}

async function describe(error, { page, problems, shot }) {
  await shot(`gagal-${Date.now()}`)
  const text = await page.evaluate(() => document.body.innerText.slice(0, 1500)).catch(() => '?')
  return new Error(`${error.stack}\nmasalah konsol: ${problems.join('\n')}\nlayar: ${text}`)
}

async function run(name) {
  if (offline[name]) return offline[name]()
  const t = await open(name)
  try {
    await scenarios[name](t)
    assert.deepEqual(t.problems, [])
  } catch (error) {
    throw await describe(error, t)
  } finally {
    await t.context.close()
  }
}

const wanted = process.argv.slice(2)
const names = [...Object.keys(scenarios), ...Object.keys(offline)].filter((name) => !wanted.length || wanted.includes(name))
const results = await Promise.allSettled(names.map(async (name) => {
  const start = Date.now()
  await run(name)
  return ((Date.now() - start) / 1000).toFixed(1)
}))
results.forEach((r, i) => console.log(r.status === 'fulfilled' ? `lulus  ${names[i]} (${r.value} dtk)` : `GAGAL  ${names[i]}\n${r.reason.message}`))
if (!names.length || results.some((r) => r.status === 'rejected')) process.exitCode = 1
else console.log('E2E lulus')
await browser.close(); await server.close(); await backend.close()
await rm(temp, { recursive: true, force: true })
