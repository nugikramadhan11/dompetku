import { Eye, EyeOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatRupiah } from '../lib/money'
import { useHiddenBalance } from '../lib/privacy'

export function Balance({ value }: { value: number | undefined }) {
  const { hidden } = useHiddenBalance()
  if (value === undefined) return '…'
  if (hidden) return <><span aria-hidden>Rp•••••</span><span className="sr-only">Saldo disembunyikan</span></>
  return formatRupiah(value)
}

/** Kartu berbentuk dompet. Kancing teal di kanan membuka/menutup saldo. */
export function WalletCard({ label, value, children }: { label: string; value: number | undefined; children: ReactNode }) {
  const { hidden, toggle } = useHiddenBalance()
  const Icon = hidden ? EyeOff : Eye
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-navy-900 p-6 text-white shadow-lift lg:p-8">
      <button type="button" onClick={toggle} aria-pressed={hidden} aria-label="Sembunyikan saldo"
        className="absolute right-0 top-5 flex h-13 w-19 items-center rounded-l-full bg-teal-600 pl-4 transition-[width] active:w-22 lg:top-7">
        <span className="grid size-6 place-items-center"><Icon size={22} aria-hidden /></span>
      </button>
      <div className="flex h-11 items-center pr-16 font-medium text-navy-300">{label}</div>
      <div className="text-[clamp(2.25rem,11.5vw,3.5rem)] font-bold leading-tight tracking-tight"><Balance value={value} /></div>
      <div className="mt-5 border-t border-dashed border-white/25 pt-5">{children}</div>
    </section>
  )
}
