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
    <NavLink to={to} end className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-medium text-muted transition-colors aria-[current=page]:bg-teal-50 aria-[current=page]:font-semibold aria-[current=page]:text-teal-800">
      <Icon size={22} aria-hidden />
      {label}
    </NavLink>
  )
}

export function Layout() {
  const { openNew } = useEditor()
  return (
    <div className="min-h-dvh lg:pl-60">
      <ScrollRestoration />
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-1 bg-navy-900 p-4 text-white lg:flex">
        <div className="mb-5 flex items-center gap-2.5 px-2 pt-2 text-lg font-bold"><img src="/icon.svg" alt="" className="size-9 rounded-lg" />{APP_NAME}</div>
        {[...tabs, ...extra].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-navy-300 hover:bg-white/8 aria-[current=page]:bg-white/12 aria-[current=page]:text-white">
            <Icon size={20} aria-hidden />{label}
          </NavLink>
        ))}
        <button type="button" onClick={() => openNew()} className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 font-semibold hover:bg-teal-600">
          <Plus size={20} aria-hidden />Catat transaksi
        </button>
      </aside>

      <main className="mx-auto max-w-5xl px-4 pb-32 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-8 lg:py-8">
        <Outlet />
      </main>

      <nav aria-label="Navigasi utama" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md gap-0.5 rounded-[1.75rem] bg-white p-1.5 shadow-[0_12px_32px_-8px_rgb(18_40_74/0.35)] lg:hidden">
        {tabs.slice(0, 2).map((tab) => <Tab key={tab.to} {...tab} />)}
        <div className="flex flex-1 items-center justify-center">
          <button type="button" onClick={() => openNew()} aria-label="Catat transaksi" className="grid size-13 place-items-center rounded-full bg-teal-700 text-white active:bg-teal-800">
            <Plus size={26} aria-hidden />
          </button>
        </div>
        {tabs.slice(2).map((tab) => <Tab key={tab.to} {...tab} />)}
      </nav>
    </div>
  )
}
