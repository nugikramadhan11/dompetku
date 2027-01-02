# Dompet Nugie

Catatan keuangan pribadi: React + TypeScript, Tailwind CSS, Supabase, Recharts.

## Coba dulu tanpa akun

```
npm install
npm run demo
```

Buka alamat yang muncul. Alamat "Network" bisa dibuka dari HP di Wi-Fi yang sama. Daftar dengan email apa saja.
Data demo tersimpan di folder `.demo-data` di komputer ini saja, tidak ikut pindah ke Supabase.

## Pasang ke Supabase

1. Buat proyek di <https://supabase.com>.
2. Buka **SQL Editor**, tempel seluruh isi `supabase/migrations/0001_ledger.sql`, lalu **Run** (sekali saja).
   Lakukan hal yang sama dengan `supabase/migrations/0002_receipts.sql` untuk fitur nota.
3. Salin `.env.example` menjadi `.env.local`. Isi URL proyek dan *publishable/anon key*. Jangan pakai *secret/service_role key*.
4. `npm run dev`, buat akun, lalu cocokkan saldo awal.
5. Setelah akunmu jadi, matikan pendaftaran akun baru di pengaturan **Authentication** Supabase.

## Pakai di HP

1. Pasang ke hosting statis seperti Vercel atau Netlify. Build: `npm run build`, folder hasil: `dist`.
   Isi dua variabel `VITE_...` yang sama di pengaturan hosting.
2. Di Supabase **Authentication > URL Configuration**, isi *Site URL* dengan alamat hosting itu.
3. Buka alamatnya di HP, lalu pilih **Tambahkan ke layar utama**.

Setelah pernah dibuka sekali, aplikasi tetap bisa dibuka tanpa internet (perlu HTTPS).

- **Bisa offline:** melihat data terakhir dan mencatat transaksi baru, termasuk foto nota. Catatannya antre di HP dan terkirim otomatis saat ada internet.
- **Perlu internet:** mengubah dan menghapus transaksi yang sudah terkirim.

## Foto nota

Teks nota dibaca di HP dengan Tesseract (gratis, tanpa API key). Pembacanya (sekitar 5 MB) diunduh sekali di belakang layar saat aplikasi pertama dibuka.
Hasilnya hanya mengisi formulir; transaksi baru tercatat setelah **Simpan** ditekan.
Foto diperkecil lalu disimpan di bucket privat `receipts` di Supabase Storage, dan ikut terhapus bila transaksinya dihapus.

## Aturan perhitungan

- Saldo tidak disimpan. Saldo selalu dihitung dari tabel `transactions` lewat view `wallet_balances`.
- Transfer adalah satu baris dengan dompet asal dan tujuan, dan tidak masuk pemasukan/pengeluaran.
- Perubahan yang membuat dompet minus ditolak, termasuk edit dan hapus transaksi lama.
- Setiap edit dan hapus dicatat di `transaction_audit` (menu Pengaturan > Jejak perubahan).
- Saldo awal bisa dikoreksi, tetapi tidak bisa dihapus.
- Rata-rata harian dibagi jumlah hari sejak transaksi pertama, bukan sejak awal periode.
- Target tabungan diisi berurutan dari yang paling lama dibuat.

## Struktur

```
supabase/migrations   skema, aturan saldo, dan keamanan (RLS)
src/lib               logika murni: uang, tanggal, ledger, analitik
src/api               akses Supabase dan hook data
src/components        komponen yang dipakai bersama
src/features          satu folder per fitur
dev                   Postgres lokal untuk demo dan pengujian
tests                 pengujian
```

## Pengujian

```
npm test            # perhitungan dan aturan database
npm run test:e2e    # alur lengkap di Chrome ukuran HP; satu bagian saja: npm run test:e2e -- nota
```
