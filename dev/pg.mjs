// Postgres asli (WebAssembly) dengan tiruan minimal skema `auth` dan `storage` Supabase.
// Dipakai oleh pengujian dan `npm run demo`; menjalankan file migrasi yang sama dengan produksi.
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const migration = (file) => readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8')

export async function openDatabase(dataDir) {
  const db = await PGlite.create(dataDir)
  const missing = async (table) => !(await db.query('select to_regclass($1) as t', [table])).rows[0].t
  if (await missing('public.transactions')) {
    await db.exec(`
      create schema auth;
      create role anon; create role authenticated;
      grant usage on schema auth, public to anon, authenticated;
      create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      alter default privileges in schema public grant all on tables to anon, authenticated;
    `)
    await db.exec(await migration('0001_ledger.sql'))
  }
  // Dicek terpisah supaya .demo-data lama ikut mendapat fitur nota.
  if (await missing('public.receipts')) {
    await db.exec(`
      create schema if not exists storage;
      grant usage on schema storage to anon, authenticated;
      create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table if not exists storage.objects (bucket_id text references storage.buckets, name text, data bytea, primary key (bucket_id, name));
      alter table storage.objects enable row level security;
      grant select, insert, update, delete on storage.objects to authenticated;
      create or replace function storage.foldername(name text) returns text[] language sql immutable as
        $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    `)
    await db.exec(await migration('0002_receipts.sql'))
  }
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
