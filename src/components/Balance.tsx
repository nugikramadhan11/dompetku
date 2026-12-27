import { Eye, EyeOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatRupiah } from '../lib/money'
import { useHiddenBalance } from '../lib/privacy'
import type { WalletKind } from '../lib/types'

export function Balance({ value }: { value: number | undefined }) {
  const { hidden } = useHiddenBalance()
  if (value === undefined) return '…'
  if (hidden) return <><span aria-hidden>Rp•••••</span><span className="sr-only">Saldo disembunyikan</span></>
  return formatRupiah(value)
}

export function HideBalanceButton({ className = 'bg-white/12 hover:bg-white/20', edge }: { className?: string; edge?: boolean }) {
  const { hidden, toggle } = useHiddenBalance()
  const Icon = hidden ? EyeOff : Eye
  return (
    <button type="button" onClick={toggle} aria-pressed={hidden} aria-label="Sembunyikan saldo"
      className={`grid h-12 min-w-12 shrink-0 place-items-center rounded-l-full text-white transition-colors ${edge ? 'rounded-r-none' : 'rounded-r-full'} ${className}`}>
      <Icon size={22} aria-hidden />
    </button>
  )
}

// Warna tetap per dompet supaya langsung dikenali di halaman mana pun.
const walletColors: Record<WalletKind, string> = { daily: 'grad-daily', savings: 'grad-savings' }

/** Kartu dompet dengan kancing seperti pada ikon aplikasi. */
export function WalletCard({ kind, label, value, action, children }: {
  kind: WalletKind; label: string; value: number | undefined; action?: ReactNode; children: ReactNode
}) {
  return (
    <section className={`relative overflow-hidden rounded-card p-5 text-white shadow-lift sm:p-6 ${walletColors[kind]}`}>
      <div aria-hidden className="absolute -right-3 top-15 flex h-14 w-20 items-center rounded-l-full bg-white/12 pl-4">
        <span className="size-5 rounded-full bg-white/25" />
      </div>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h2 className="font-semibold">{label}</h2>
        {action}
      </div>
      <div className="mt-3 pr-16 text-[clamp(1.75rem,8.5vw,2.5rem)] font-bold leading-tight tracking-tight"><Balance value={value} /></div>
      <div className="mt-6">{children}</div>
    </section>
  )
}
