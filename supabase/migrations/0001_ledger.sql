-- =====================================================================
-- Ledger keuangan pribadi
--
-- Prinsip:
--   * Tabel `transactions` adalah satu-satunya sumber kebenaran.
--   * Saldo TIDAK disimpan di kolom mana pun; selalu dihitung dari transaksi
--     (view `wallet_balances`), sehingga edit/hapus pasti konsisten.
--   * Transfer adalah satu baris dengan dompet asal + tujuan, jadi tidak
--     mungkin "setengah jadi" dan tidak terhitung pemasukan/pengeluaran.
--   * Nominal disimpan sebagai bilangan bulat Rupiah (tanpa floating point).
--
-- Jalankan seluruh isi file ini sekali di Supabase > SQL Editor.
-- =====================================================================

begin;

-- ---------- Tabel ----------------------------------------------------

create table public.wallets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('daily', 'savings')),
  name       text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (user_id, kind),
  unique (id, user_id)
);

create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type       text not null check (type in ('income', 'expense')),
  name       text not null check (char_length(name) between 1 and 40),
  icon       text not null default 'tag',
  sort_order int  not null default 0,
  unique (user_id, type, name),
  unique (id, user_id, type)
);

create table public.transactions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type         text not null check (type in ('opening', 'income', 'expense', 'transfer')),
  amount       bigint not null check (amount <= 1000000000000),
  wallet_id    uuid not null,          -- dompet asal (transfer) / dompet terkait
  to_wallet_id uuid,                   -- hanya untuk transfer
  category_id  uuid,                   -- hanya untuk pemasukan/pengeluaran
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  description  text not null default '' check (char_length(description) <= 500),
  occurred_on  date not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  -- Hanya saldo awal yang boleh nol.
  constraint amount_positive check (amount > 0 or (type = 'opening' and amount = 0)),
  constraint shape_by_type check (
    case type
      when 'transfer' then to_wallet_id is not null and to_wallet_id <> wallet_id and category_id is null
      when 'opening'  then to_wallet_id is null and category_id is null
      else                 to_wallet_id is null and category_id is not null
    end
  ),

  -- Foreign key gabungan: dompet & kategori harus milik pengguna yang sama,
  -- dan tipe kategori harus sama dengan tipe transaksi.
  -- Deferred supaya penghapusan akun (cascade) tidak bergantung pada urutan.
  constraint wallet_owner    foreign key (wallet_id, user_id)
    references public.wallets (id, user_id) deferrable initially deferred,
  constraint to_wallet_owner foreign key (to_wallet_id, user_id)
    references public.wallets (id, user_id) deferrable initially deferred,
  constraint category_match  foreign key (category_id, user_id, type)
    references public.categories (id, user_id, type) deferrable initially deferred
);

create unique index one_opening_per_wallet on public.transactions (wallet_id) where type = 'opening';
create index transactions_by_date      on public.transactions (user_id, occurred_on desc, created_at desc);
create index transactions_by_wallet    on public.transactions (wallet_id);
create index transactions_by_to_wallet on public.transactions (to_wallet_id) where to_wallet_id is not null;

create table public.savings_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 60),
  target_amount bigint not null check (target_amount between 1 and 1000000000000),
  target_date   date,
  created_at    timestamptz not null default now()
);
create index savings_goals_by_user on public.savings_goals (user_id, created_at);

-- Jejak perubahan: isi lama & baru setiap kali transaksi diedit/dihapus.
create table public.transaction_audit (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users (id) on delete cascade,
  transaction_id uuid not null,
  action         text not null check (action in ('update', 'delete')),
  old_data       jsonb not null,
  new_data       jsonb,
  changed_at     timestamptz not null default now()
);
create index transaction_audit_by_user on public.transaction_audit (user_id, changed_at desc);

-- ---------- Saldo (dihitung, bukan disimpan) -------------------------

create view public.wallet_balances with (security_invoker = true) as
select
  w.id, w.user_id, w.kind, w.name,
  coalesce(sum(
    case
      when t.type in ('opening', 'income')                  then t.amount
      when t.type = 'expense'                               then -t.amount
      when t.type = 'transfer' and t.wallet_id = w.id       then -t.amount
      when t.type = 'transfer' and t.to_wallet_id = w.id    then t.amount
    end
  ), 0)::bigint as balance
from public.wallets w
left join public.transactions t on t.wallet_id = w.id or t.to_wallet_id = w.id
group by w.id;

-- ---------- Trigger --------------------------------------------------

create function public.tx_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Serialkan perubahan per pengguna agar dua perangkat yang menyimpan
  -- bersamaan tidak sama-sama lolos cek saldo.
  perform pg_advisory_xact_lock(hashtextextended(coalesce(new.user_id, old.user_id)::text, 0));

  if tg_op = 'DELETE' then
    return old;
  end if;

  -- Zona waktu paling timur di Indonesia (WIT), agar "hari ini" selalu sah.
  if new.occurred_on > (now() at time zone 'Asia/Jayapura')::date then
    raise exception 'FUTURE_DATE';
  end if;

  if tg_op = 'UPDATE' then
    if (old.type = 'opening' or new.type = 'opening')
       and (old.type <> new.type or old.wallet_id <> new.wallet_id) then
      raise exception 'OPENING_LOCKED';
    end if;
    new.id := old.id;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  return new;
end $$;

create trigger tx_before_write before insert or update or delete on public.transactions
for each row execute function public.tx_before_write();

create function public.tx_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  bad_kind text;
begin
  -- Tidak ada dompet yang boleh bersaldo minus setelah perubahan apa pun,
  -- termasuk saat mengedit atau menghapus transaksi lama.
  select b.kind into bad_kind
  from public.wallet_balances b
  where b.balance < 0
    and b.id in (
      select x from unnest(array[
        case when tg_op <> 'DELETE' then new.wallet_id end,
        case when tg_op <> 'DELETE' then new.to_wallet_id end,
        case when tg_op <> 'INSERT' then old.wallet_id end,
        case when tg_op <> 'INSERT' then old.to_wallet_id end
      ]) as x where x is not null
    )
  limit 1;
  if bad_kind is not null then
    raise exception 'INSUFFICIENT_BALANCE:%', bad_kind;
  end if;

  if tg_op = 'UPDATE' and (to_jsonb(old) - 'updated_at') is distinct from (to_jsonb(new) - 'updated_at') then
    insert into public.transaction_audit (user_id, transaction_id, action, old_data, new_data)
    values (old.user_id, old.id, 'update', to_jsonb(old), to_jsonb(new));
  elsif tg_op = 'DELETE' and exists (select 1 from auth.users u where u.id = old.user_id) then
    insert into public.transaction_audit (user_id, transaction_id, action, old_data)
    values (old.user_id, old.id, 'delete', to_jsonb(old));
  end if;
  return null;
end $$;

create trigger tx_after_write after insert or update or delete on public.transactions
for each row execute function public.tx_after_write();

-- ---------- Fungsi (RPC) ---------------------------------------------

-- Menyiapkan dompet, kategori, dan transaksi saldo awal. Aman dipanggil dua kali.
create function public.initialize_ledger(p_savings bigint, p_daily bigint, p_date date)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  savings_id uuid;
  daily_id uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 0));
  if exists (select 1 from public.wallets where user_id = uid) then return; end if;

  insert into public.wallets (user_id, kind, name) values (uid, 'savings', 'Tabungan') returning id into savings_id;
  insert into public.wallets (user_id, kind, name) values (uid, 'daily', 'Uang Jajan') returning id into daily_id;

  insert into public.categories (user_id, type, name, icon, sort_order) values
    (uid, 'expense', 'Makan & Minum', 'food', 1),
    (uid, 'expense', 'Transportasi', 'transport', 2),
    (uid, 'expense', 'Belanja', 'shopping', 3),
    (uid, 'expense', 'Tagihan', 'bill', 4),
    (uid, 'expense', 'Pulsa & Internet', 'phone', 5),
    (uid, 'expense', 'Kesehatan', 'health', 6),
    (uid, 'expense', 'Pendidikan', 'education', 7),
    (uid, 'expense', 'Hiburan', 'fun', 8),
    (uid, 'expense', 'Sosial & Donasi', 'social', 9),
    (uid, 'expense', 'Lainnya', 'other', 10),
    (uid, 'income', 'Gaji', 'salary', 1),
    (uid, 'income', 'Uang Saku', 'allowance', 2),
    (uid, 'income', 'Usaha', 'business', 3),
    (uid, 'income', 'Bonus & Hadiah', 'gift', 4),
    (uid, 'income', 'Lainnya', 'other', 5);

  insert into public.transactions (user_id, type, amount, wallet_id, name, occurred_on) values
    (uid, 'opening', p_savings, savings_id, 'Saldo awal Tabungan', p_date),
    (uid, 'opening', p_daily, daily_id, 'Saldo awal Uang Jajan', p_date);
end $$;

-- Total pemasukan & pengeluaran per hari. Saldo awal dan transfer tidak ikut.
create function public.daily_totals(p_from date, p_to date)
returns table (day date, income bigint, expense bigint)
language sql stable security invoker set search_path = '' as $$
  select occurred_on,
         coalesce(sum(amount) filter (where type = 'income'), 0)::bigint,
         coalesce(sum(amount) filter (where type = 'expense'), 0)::bigint
  from public.transactions
  where type in ('income', 'expense') and occurred_on between p_from and p_to
  group by occurred_on
  order by occurred_on
$$;

create function public.category_totals(p_from date, p_to date)
returns table (category_id uuid, total bigint)
language sql stable security invoker set search_path = '' as $$
  select category_id, sum(amount)::bigint
  from public.transactions
  where type = 'expense' and occurred_on between p_from and p_to
  group by category_id
  order by 2 desc
$$;

-- ---------- Keamanan: setiap orang hanya melihat datanya sendiri ------

alter table public.wallets           enable row level security;
alter table public.categories        enable row level security;
alter table public.transactions      enable row level security;
alter table public.savings_goals     enable row level security;
alter table public.transaction_audit enable row level security;

create policy own_read on public.wallets           for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.categories        for select to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.transaction_audit for select to authenticated using (user_id = (select auth.uid()));

create policy own_read   on public.transactions for select to authenticated using (user_id = (select auth.uid()));
-- Saldo awal hanya dibuat lewat initialize_ledger dan tidak bisa dihapus (boleh diedit).
create policy own_insert on public.transactions for insert to authenticated
  with check (user_id = (select auth.uid()) and type <> 'opening');
create policy own_update on public.transactions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_delete on public.transactions for delete to authenticated
  using (user_id = (select auth.uid()) and type <> 'opening');

create policy own_all on public.savings_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.wallets, public.categories, public.transactions, public.savings_goals,
  public.transaction_audit, public.wallet_balances from anon, authenticated;
grant select on public.wallets, public.categories, public.transaction_audit, public.wallet_balances to authenticated;
grant select, insert, update, delete on public.transactions, public.savings_goals to authenticated;

revoke execute on function public.initialize_ledger(bigint, bigint, date),
  public.daily_totals(date, date), public.category_totals(date, date),
  public.tx_before_write(), public.tx_after_write() from public, anon, authenticated;
grant execute on function public.initialize_ledger(bigint, bigint, date),
  public.daily_totals(date, date), public.category_totals(date, date) to authenticated;

commit;
