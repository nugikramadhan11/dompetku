import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useWallets } from '../../api/hooks'
import { Balance } from '../../components/Balance'
import { Button, Card, ErrorNote, PageTitle, Skeleton } from '../../components/ui'
import { useEditor } from '../transactions/editor'

export function WalletsPage() {
  const wallets = useWallets()
  const { openNew } = useEditor()
  const total = wallets.data?.reduce((sum, w) => sum + w.balance, 0) ?? 0

  return (
    <>
      <PageTitle>Dompet</PageTitle>
      {wallets.error && !wallets.data ? <ErrorNote error={wallets.error} onRetry={() => void wallets.refetch()} /> : !wallets.data ? <Skeleton className="h-72" /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {wallets.data.map((wallet) => (
              <Card key={wallet.id} title={wallet.name} action={wallet.kind === 'savings' && (
                <Link to="/tabungan" className="flex items-center py-2 text-sm font-semibold text-teal-700">Target & riwayat<ChevronRight size={17} aria-hidden /></Link>
              )}>
                <div className="text-3xl font-bold tracking-tight"><Balance value={wallet.balance} /></div>
                <p className="mt-1 text-sm text-muted">{wallet.kind === 'daily' ? 'Dipakai untuk pengeluaran harian.' : 'Terpisah dari pengeluaran harian.'}</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => openNew({ type: 'income', wallet: wallet.kind })}>Catat masuk</Button>
                  <Button variant="secondary" onClick={() => openNew({ type: 'expense', wallet: wallet.kind })}>Catat keluar</Button>
                </div>
              </Card>
            ))}
          </div>
          <Card>
            <div className="flex items-center justify-between"><span className="text-muted">Total aset</span><span className="text-lg font-bold"><Balance value={total} /></span></div>
            <Button className="mt-4 w-full" onClick={() => openNew({ type: 'transfer', wallet: 'savings' })}><ArrowLeftRight size={18} aria-hidden />Transfer antar-dompet</Button>
            <p className="mt-2 text-center text-sm text-muted">Transfer tidak dihitung sebagai pemasukan atau pengeluaran.</p>
          </Card>
        </div>
      )}
    </>
  )
}
