// Menguji file migrasi yang sebenarnya di Postgres, sebagai pengguna biasa dengan RLS aktif.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
// @ts-expect-error modul JS tanpa tipe
import { asUser, openDatabase } from '../dev/pg.mjs'

const DAY = '2026-01-10'
let db: any
let user: string
let w: { daily: string; savings: string }
let cat: { expense: string; income: string }

const run = (sql: string, params: unknown[] = [], uid: string | null = user): Promise<any[]> =>
  asUser(db, uid, async (t: any) => (await t.query(sql, params)).rows)

async function newUser() {
  const id = (await db.query('insert into auth.users default values returning id')).rows[0].id as string
  await run('select initialize_ledger(4000000, 700000, $1)', [DAY], id)
  return id
}
const balances = async (uid = user) =>
  Object.fromEntries((await run('select kind, balance from wallet_balances', [], uid)).map((r) => [r.kind, r.balance]))

const add = async (type: string, amount: number, wallet: string, to: string | null = null, day = DAY) => {
  const category = type === 'expense' ? cat.expense : type === 'income' ? cat.income : null
  return (await run(
    `insert into transactions (type, amount, wallet_id, to_wallet_id, category_id, name, occurred_on)
     values ($1,$2,$3,$4,$5,'t',$6) returning id`, [type, amount, wallet, to, category, day]))[0].id as string
}

beforeAll(async () => { db = await openDatabase() })
afterAll(() => db.close())
beforeEach(async () => {
  user = await newUser()
  w = Object.fromEntries((await run('select id, kind from wallets')).map((r) => [r.kind, r.id])) as typeof w
  cat = Object.fromEntries((await run('select distinct on (type) id, type from categories')).map((r) => [r.type, r.id])) as typeof cat
})

describe('saldo', () => {
  it('dimulai dari data awal dan aman diinisialisasi dua kali', async () => {
    await run('select initialize_ledger(1, 1, $1)', [DAY])
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 700_000 })
  })
  it('pengeluaran harian hanya mengurangi uang jajan', async () => {
    await add('expense', 25_000, w.daily)
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 675_000 })
  })
  it('edit nominal, tipe, dan dompet menghitung ulang saldo', async () => {
    const id = await add('expense', 25_000, w.daily)
    await run('update transactions set amount = 40000 where id = $1', [id])
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 660_000 })
    await run('update transactions set wallet_id = $2 where id = $1', [id, w.savings])
    expect(await balances()).toEqual({ savings: 3_960_000, daily: 700_000 })
    await run(`update transactions set type = 'income', category_id = $2 where id = $1`, [id, cat.income])
    expect(await balances()).toEqual({ savings: 4_040_000, daily: 700_000 })
    await run(`update transactions set type = 'transfer', category_id = null, to_wallet_id = $2 where id = $1`, [id, w.daily])
    expect(await balances()).toEqual({ savings: 3_960_000, daily: 740_000 })
  })
  it('hapus mengembalikan saldo', async () => {
    const id = await add('expense', 25_000, w.daily)
    await run('delete from transactions where id = $1', [id])
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 700_000 })
  })
  it('transfer tidak dihitung pemasukan/pengeluaran', async () => {
    await add('transfer', 300_000, w.savings, w.daily)
    expect(await balances()).toEqual({ savings: 3_700_000, daily: 1_000_000 })
    expect(await run('select * from daily_totals($1,$1)', [DAY])).toEqual([])
  })
  it('menolak perubahan yang membuat saldo minus, tanpa mengubah apa pun', async () => {
    await expect(add('expense', 700_001, w.daily)).rejects.toThrow('INSUFFICIENT_BALANCE:daily')
    const income = await add('income', 100_000, w.daily)
    await add('expense', 800_000, w.daily)
    await expect(run('delete from transactions where id = $1', [income])).rejects.toThrow('INSUFFICIENT_BALANCE')
    await expect(run('update transactions set amount = 99999 where id = $1', [income])).rejects.toThrow('INSUFFICIENT_BALANCE')
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 0 })
  })
  it('cocok dengan model pembanding setelah ratusan operasi acak', async () => {
    let seed = 42
    const rand = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    const model = new Map<string, { type: string; amount: number; from: 'daily' | 'savings' }>()
    const expected = () => {
      const b = { savings: 4_000_000, daily: 700_000 }
      let income = 0, expense = 0
      for (const t of model.values()) {
        const other = t.from === 'daily' ? 'savings' : 'daily'
        if (t.type === 'income') { b[t.from] += t.amount; income += t.amount }
        else { b[t.from] -= t.amount; if (t.type === 'transfer') b[other] += t.amount; else expense += t.amount }
      }
      return { b, income, expense }
    }
    let rejected = 0
    for (let i = 0; i < 400; i++) {
      const ids = [...model.keys()]
      const op = ids.length ? rand(4) : 0
      const id = ids[rand(Math.max(ids.length, 1))]!
      const entry = { type: ['income', 'expense', 'transfer'][rand(3)]!, amount: 1 + rand(900_000), from: (['daily', 'savings'] as const)[rand(2)]! }
      const to = entry.type === 'transfer' ? w[entry.from === 'daily' ? 'savings' : 'daily'] : null
      const before = new Map(model)
      let action: () => Promise<unknown>
      if (op <= 1) action = async () => { const n = await add(entry.type, entry.amount, w[entry.from], to); model.set(n, entry) }
      else if (op === 2) {
        model.set(id, entry)
        const category = entry.type === 'transfer' ? null : cat[entry.type as 'income' | 'expense']
        action = () => run('update transactions set type=$2, amount=$3, wallet_id=$4, to_wallet_id=$5, category_id=$6 where id=$1',
          [id, entry.type, entry.amount, w[entry.from], to, category])
      } else { model.delete(id); action = () => run('delete from transactions where id=$1', [id]) }
      try { await action() } catch (e) {
        expect(String(e)).toContain('INSUFFICIENT_BALANCE')
        model.clear(); before.forEach((v, k) => model.set(k, v)); rejected++
      }
      if (i % 20 === 19) expect(await balances()).toEqual(expected().b)
    }
    expect(rejected).toBeGreaterThan(0)
    const { b, income, expense } = expected()
    expect(await balances()).toEqual(b)
    const [totals] = await run('select income, expense from daily_totals($1,$1)', [DAY])
    expect(totals).toEqual({ income, expense })
    const [{ sum }] = await run('select sum(total)::bigint as sum from category_totals($1,$1)', [DAY])
    expect(sum ?? 0).toBe(expense)
  }, 60_000)
})

describe('aturan data', () => {
  it('menolak data yang tidak sah', async () => {
    await expect(add('expense', 0, w.daily)).rejects.toThrow('amount_positive')
    await expect(add('transfer', 1, w.daily, w.daily)).rejects.toThrow('shape_by_type')
    await expect(add('expense', 1, w.daily, null, '2999-01-01')).rejects.toThrow('FUTURE_DATE')
    await expect(run(`insert into transactions (type, amount, wallet_id, category_id, name, occurred_on) values ('expense',1,$1,$2,'x',$3)`,
      [w.daily, cat.income, DAY])).rejects.toThrow('category_match')
  })
  it('saldo awal bisa dikoreksi tetapi tidak bisa dihapus, digandakan, atau diubah jenisnya', async () => {
    await run(`update transactions set amount = 650000 where type = 'opening' and wallet_id = $1`, [w.daily])
    await run(`delete from transactions where type = 'opening'`)
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 650_000 })
    await expect(run(`update transactions set type = 'income', category_id = $1 where type = 'opening'`, [cat.income])).rejects.toThrow('OPENING_LOCKED')
    await expect(run(`insert into transactions (type, amount, wallet_id, name, occurred_on) values ('opening',1,$1,'x',$2)`, [w.daily, DAY])).rejects.toThrow()
  })
  it('mencatat jejak edit dan hapus', async () => {
    const id = await add('expense', 25_000, w.daily)
    await run('update transactions set amount = 30000 where id = $1', [id])
    await run('update transactions set amount = 30000 where id = $1', [id])
    await run('delete from transactions where id = $1', [id])
    const log = await run('select action, old_data from transaction_audit order by id')
    expect(log.map((r) => [r.action, r.old_data.amount])).toEqual([['update', 25_000], ['delete', 30_000]])
  })
})

describe('keamanan', () => {
  it('pengguna lain dan tamu tidak bisa melihat atau mengubah data', async () => {
    const id = await add('expense', 25_000, w.daily)
    const stranger = await newUser()
    expect(await run('select * from transactions where id = $1', [id], stranger)).toEqual([])
    await run('delete from transactions where id = $1', [id], stranger)
    await run('update transactions set amount = 1 where id = $1', [id], stranger)
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 675_000 })
    expect(await balances(stranger)).toEqual({ savings: 4_000_000, daily: 700_000 })
    const [c] = await run(`select id from categories where type = 'expense' limit 1`, [], stranger)
    await expect(run(`insert into transactions (type, amount, wallet_id, category_id, name, occurred_on) values ('expense',1,$1,$2,'x',$3)`,
      [w.daily, c.id, DAY], stranger)).rejects.toThrow('wallet_owner')
    for (const table of ['transactions', 'wallet_balances', 'wallets', 'transaction_audit', 'savings_goals'])
      await expect(run(`select * from ${table}`, [], null)).rejects.toThrow('permission denied')
    await expect(run('select initialize_ledger(1,1,$1)', [DAY], null)).rejects.toThrow('permission denied')
    await expect(run('update wallets set name = $1', ['x'])).rejects.toThrow('permission denied')
    await expect(run('delete from transaction_audit')).rejects.toThrow('permission denied')
  })
  it('akun bisa dihapus beserta seluruh datanya', async () => {
    await add('transfer', 25_000, w.daily, w.savings)
    await db.query('delete from auth.users where id = $1', [user])
    expect((await db.query('select count(*)::int as n from transactions where user_id = $1', [user])).rows[0].n).toBe(0)
  })
})

describe('nota', () => {
  const id = '11111111-1111-4111-8111-111111111111'
  const save = (amount: number, uid = user) => run('select save_receipt($1, $2, $3, $4)', [
    id, { amount, wallet_id: w.daily, category_id: cat.expense, name: 'Warung', description: '', occurred_on: DAY },
    JSON.stringify([{ name: 'Nasi', qty: 1, amount }]), `${uid}/${id}.jpg`], uid)

  it('tersimpan bersama transaksinya, dan aman diulang', async () => {
    await save(20_000); await save(20_000)
    expect(await balances()).toEqual({ savings: 4_000_000, daily: 680_000 })
    expect((await run('select items from receipts'))[0].items).toEqual([{ name: 'Nasi', qty: 1, amount: 20_000 }])
    await run('delete from transactions where id = $1', [id])
    expect(await run('select * from receipts')).toEqual([])
  })
  it('batal seluruhnya bila saldo kurang', async () => {
    await expect(save(700_001)).rejects.toThrow('INSUFFICIENT_BALANCE:daily')
    expect(await run('select * from receipts')).toEqual([])
  })
  it('nota dan foto orang lain tidak bisa dibaca atau ditulis', async () => {
    await save(20_000)
    const photo = (owner: string, uid: string) => run(`insert into storage.objects values ('receipts', $1, 'x')`, [`${owner}/a.jpg`], uid)
    await photo(user, user)
    const other = await newUser()
    expect(await run('select * from receipts', [], other)).toEqual([])
    expect(await run('select * from storage.objects', [], other)).toEqual([])
    await expect(photo(user, other)).rejects.toThrow('row-level security')
    await expect(run('insert into receipts (transaction_id, photo_path) values ($1, $2)', [id, 'x'], other)).rejects.toThrow()
    await run('delete from transactions where id = $1', [id])
  })
})
