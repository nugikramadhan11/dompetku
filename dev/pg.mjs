// Postgres asli (WebAssembly) dengan tiruan minimal skema `auth` Supabase.
// Dipakai oleh pengujian dan `npm run demo`; menjalankan file migrasi yang sama dengan produksi.
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const migration = new URL('../supabase/migrations/0001_ledger.sql', import.meta.url)

export async function openDatabase(dataDir) {
  const db = await PGlite.create(dataDir)
  const { rows } = await db.query(`select to_regclass('public.transactions') as t`)
  if (rows[0].t) return db
  await db.exec(`
    create schema auth;
    create role anon; create role authenticated;
    grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `)
  await db.exec(await readFile(migration, 'utf8'))
  return db
}

/** Menjalankan query persis seperti Supabase: role `authenticated` + klaim JWT, sehingga RLS berlaku. */
export function asUser(db, userId, work) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ''])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    return work(tx)
  })
}
