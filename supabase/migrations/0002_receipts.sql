-- =====================================================================
-- Nota: rincian barang + foto untuk sebuah transaksi.
--
-- Jalankan seluruh isi file ini sekali di Supabase > SQL Editor,
-- SETELAH 0001_ledger.sql. Data lama tidak berubah.
-- =====================================================================

begin;

create table public.receipts (
  transaction_id uuid primary key references public.transactions (id) on delete cascade,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Daftar barang: [{ "name": text, "qty": angka, "amount": rupiah }]. Nominal resmi tetap di `transactions`.
  items          jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200),
  photo_path     text not null,
  created_at     timestamptz not null default now()
);
create index receipts_by_user on public.receipts (user_id);

alter table public.receipts enable row level security;
create policy own_all on public.receipts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.transactions t where t.id = transaction_id and t.user_id = (select auth.uid()))
  );
revoke all on public.receipts from anon, authenticated;
grant select, insert, update, delete on public.receipts to authenticated;

-- Transaksi dan notanya tersimpan bersama atau tidak sama sekali. Aman diulang dengan id yang sama.
create function public.save_receipt(p_id uuid, p_tx jsonb, p_items jsonb, p_photo_path text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.transactions (id, type, amount, wallet_id, category_id, name, description, occurred_on)
  values (p_id, 'expense', (p_tx->>'amount')::bigint, (p_tx->>'wallet_id')::uuid, (p_tx->>'category_id')::uuid,
          p_tx->>'name', p_tx->>'description', (p_tx->>'occurred_on')::date)
  on conflict (id) do update set
    type = excluded.type, amount = excluded.amount, wallet_id = excluded.wallet_id, to_wallet_id = null,
    category_id = excluded.category_id, name = excluded.name, description = excluded.description,
    occurred_on = excluded.occurred_on;
  insert into public.receipts (transaction_id, items, photo_path) values (p_id, p_items, p_photo_path)
  on conflict (transaction_id) do update set items = excluded.items, photo_path = excluded.photo_path;
end $$;
revoke execute on function public.save_receipt(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.save_receipt(uuid, jsonb, jsonb, text) to authenticated;

-- Foto disimpan di bucket privat, satu folder per pengguna: <user_id>/<transaction_id>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy receipts_own_photos on storage.objects for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
