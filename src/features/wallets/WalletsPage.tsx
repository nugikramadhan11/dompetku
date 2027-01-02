import { ArrowLeftRight, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { useWallets } from '../../api/hooks'
import { Balance, HideBalanceButton, WalletCard } from '../../components/Balance'
import { Button, Card, ErrorNote, PageTitle, Skeleton } from '../../components/ui'
import { useEditor } from '../transactions/editor'

export function WalletsPage() {
  const wallets = useWallets()
  const { openNew } = useEditor()
  const total = wallets.data?.reduce((sum, w) => sum + w.balance, 0) ?? 0

  return (
    <>
      <PageTitle action={<HideBalanceButton />}>Dompet</PageTitle>
      {wallets.error && !wallets.data ? <ErrorNote error={wallets.error} onRetry={() => void wallets.refetch()} /> : !wallets.data ? <Skeleton className="h-72" /> : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {wallets.data.map((wallet) => (
              <WalletCard key={wallet.id} kind={wallet.kind} label={wallet.name} value={wallet.balance} action={wallet.kind === 'savings' && (
                <Link viewTransition to="/tabungan" className="-my-2 flex min-h-11 items-center text-sm font-semibold">Target & riwayat<ChevronRight size={17} aria-hidden /></Link>
              )}>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="onDark" onClick={() => openNew({ type: 'income', wallet: wallet.kind })}>Catat masuk</Button>
                  <Button variant="onDark" onClick={() => openNew({ type: 'expense', wallet: wallet.kind })}>Catat keluar</Button>
                </div>
              </WalletCard>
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
