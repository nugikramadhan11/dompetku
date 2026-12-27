import { ChartColumn, House, List, Plus, Settings, Target, Wallet } from 'lucide-react'
import { NavLink, Outlet, ScrollRestoration } from 'react-router'
import { APP_NAME } from '../lib/personal'
import { useEditor } from '../features/transactions/editor'

const tabs = [
  { to: '/', label: 'Beranda', icon: House },
  { to: '/riwayat', label: 'Riwayat', icon: List },
  { to: '/dompet', label: 'Dompet', icon: Wallet },
  { to: '/analisis', label: 'Analisis', icon: ChartColumn },
]
const extra = [
  { to: '/tabungan', label: 'Tabungan', icon: Target },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings },
]

function Tab({ to, label, icon: Icon }: (typeof tabs)[number]) {
  return (
    <NavLink to={to} end className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted transition-colors aria-[current=page]:font-bold aria-[current=page]:text-teal aria-[current=page]:[&>svg]:fill-teal/20">
      <Icon size={23} aria-hidden />
      {label}
    </NavLink>
  )
}

export function Layout() {
  const { openNew } = useEditor()
  return (
    <div className="min-h-dvh lg:pl-60">
      <ScrollRestoration />
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-1 grad-brand p-4 text-white lg:flex">
        <div className="mb-5 flex items-center gap-2.5 px-2 pt-2 text-lg font-bold"><img src="/icon.svg" alt="" className="size-9 rounded-lg" />{APP_NAME}</div>
        {[...tabs, ...extra].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-yale-soft hover:bg-white/8 aria-[current=page]:bg-white/12 aria-[current=page]:text-white">
            <Icon size={20} aria-hidden />{label}
          </NavLink>
        ))}
        <button type="button" onClick={() => openNew()} className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white/15 font-semibold hover:bg-white/25">
          <Plus size={20} aria-hidden />Catat transaksi
        </button>
      </aside>

      <main className="mx-auto max-w-5xl px-4 pb-32 lg:px-8 lg:py-8">
        <Outlet />
      </main>

      <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-20 rounded-t-3xl bg-white px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_-10px_rgb(40_75_99/0.28)] lg:hidden">
        <div className="mx-auto flex max-w-md">
        {tabs.slice(0, 2).map((tab) => <Tab key={tab.to} {...tab} />)}
        <button type="button" onClick={() => openNew()} aria-label="Catat transaksi" className="group flex flex-1 flex-col items-center justify-end pb-2.5 text-xs font-semibold text-teal">
          <span className="-mt-7 mb-1.5 grid size-15 place-items-center rounded-full grad-action text-white shadow-lift ring-6 ring-white transition-transform group-active:scale-95"><Plus size={28} aria-hidden /></span>
          Catat
        </button>
        {tabs.slice(2).map((tab) => <Tab key={tab.to} {...tab} />)}
        </div>
      </nav>
    </div>
  )
}
