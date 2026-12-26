const walletNames: Record<string, string> = { daily: 'Uang Jajan', savings: 'Tabungan' }

const known: [RegExp, string][] = [
  [/FUTURE_DATE/, 'Tanggal transaksi tidak boleh di masa depan.'],
  [/OPENING_LOCKED/, 'Jenis dan dompet saldo awal tidak bisa diubah.'],
  [/invalid login credentials/i, 'Email atau kata sandi salah.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Buka tautan di email kamu dulu.'],
  [/already registered/i, 'Email ini sudah terdaftar. Silakan masuk.'],
  [/signups not allowed/i, 'Pendaftaran akun baru sedang ditutup.'],
  [/password should be/i, 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.'],
  [/rate limit|too many requests/i, 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'],
  [/failed to fetch|network|load failed/i, 'Tidak ada koneksi. Periksa internet kamu lalu coba lagi.'],
  [/jwt/i, 'Sesi berakhir. Muat ulang lalu masuk lagi.'],
  [/relation .* does not exist|schema cache/i, 'Tabel database belum ada. Jalankan file migrasi SQL di Supabase dulu.'],
]

export function errorMessage(error: unknown): string {
  const raw = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  const short = raw.match(/INSUFFICIENT_BALANCE:(\w+)/)
  if (short) return `Saldo ${walletNames[short[1]!] ?? 'dompet'} tidak cukup, jadi perubahan ini dibatalkan.`
  return known.find(([pattern]) => pattern.test(raw))?.[1] ?? `Terjadi kesalahan: ${raw}`
}
