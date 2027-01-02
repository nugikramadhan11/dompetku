const walletNames: Record<string, string> = { daily: 'Uang Jajan', savings: 'Tabungan' }

const networkPattern = /failed to fetch|network|load failed|timeout/i

const known: [RegExp, string][] = [
  [/FUTURE_DATE/, 'Tanggal transaksi tidak boleh di masa depan.'],
  [/OPENING_LOCKED/, 'Jenis dan dompet saldo awal tidak bisa diubah.'],
  [/invalid login credentials/i, 'Email atau kata sandi salah.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Buka tautan di email kamu dulu.'],
  [/already registered/i, 'Email ini sudah terdaftar. Silakan masuk.'],
  [/signups not allowed/i, 'Pendaftaran akun baru sedang ditutup.'],
  [/password should be/i, 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.'],
  [/rate limit|too many requests/i, 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'],
  [networkPattern, 'Tidak ada koneksi. Periksa internet kamu lalu coba lagi.'],
  [/bucket not found/i, 'Tempat foto nota belum ada. Jalankan file migrasi 0002 di Supabase dulu.'],
  [/save_receipt|receipts/, 'Fitur nota belum aktif. Jalankan file migrasi 0002 di Supabase dulu.'],
  [/OCR_NOT_READY/, 'Pembaca nota belum selesai diunduh. Isi sendiri dulu, fotonya tetap disimpan.'],
  [/jwt/i, 'Sesi berakhir. Muat ulang lalu masuk lagi.'],
  [/relation .* does not exist|schema cache/i, 'Tabel database belum ada. Jalankan file migrasi SQL di Supabase dulu.'],
]

/** Permintaan tidak sampai ke server, jadi aman dikirim ulang nanti. */
export function isNetworkError(error: unknown): boolean {
  return networkPattern.test(error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error))
}

export function errorMessage(error: unknown): string {
  const raw = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  const short = raw.match(/INSUFFICIENT_BALANCE:(\w+)/)
  if (short) return `Saldo ${walletNames[short[1]!] ?? 'dompet'} tidak cukup, jadi perubahan ini dibatalkan.`
  return known.find(([pattern]) => pattern.test(raw))?.[1] ?? `Terjadi kesalahan: ${raw}`
}
