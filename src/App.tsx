import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { useWallets } from './api/hooks'
import { SyncProvider } from './api/sync'
import { Layout } from './components/Layout'
import { ErrorNote, Skeleton } from './components/ui'
import { AnalyticsPage } from './features/analytics/AnalyticsPage'
import { SessionGate } from './features/auth/session'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { OnboardingPage } from './features/onboarding/OnboardingPage'
import { SavingsPage } from './features/savings/SavingsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { EditorProvider } from './features/transactions/editor'
import { HistoryPage } from './features/transactions/HistoryPage'
import { WalletsPage } from './features/wallets/WalletsPage'
import { isConfigured } from './lib/supabase'

const router = createBrowserRouter([
  {
    element: <EditorProvider><Layout /></EditorProvider>,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/riwayat', element: <HistoryPage /> },
      { path: '/dompet', element: <WalletsPage /> },
      { path: '/tabungan', element: <SavingsPage /> },
      { path: '/analisis', element: <AnalyticsPage /> },
      { path: '/pengaturan', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

function Ledger() {
  const wallets = useWallets()
  if (wallets.data) return wallets.data.length ? <RouterProvider router={router} /> : <OnboardingPage />
  return (
    <main className="mx-auto max-w-md p-4">
      {wallets.error ? <ErrorNote error={wallets.error} onRetry={() => void wallets.refetch()} /> : <Skeleton className="h-64" />}
    </main>
  )
}

export function App() {
  if (!isConfigured) {
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="text-xl font-bold">Supabase belum diatur</h1>
        <p className="mt-2 text-muted">Isi VITE_SUPABASE_URL dan VITE_SUPABASE_KEY di file .env.local, lalu jalankan ulang. Langkahnya ada di README.md.</p>
      </main>
    )
  }
  return <SessionGate><SyncProvider><Ledger /></SyncProvider></SessionGate>
}
