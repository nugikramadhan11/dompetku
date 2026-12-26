import { LogOut } from 'lucide-react'
import { useAudit, useTransactions } from '../../api/hooks'
import { Button, Card, Empty, ErrorNote, PageTitle, Skeleton } from '../../components/ui'
import { formatRupiah } from '../../lib/money'
import { supabase } from '../../lib/supabase'
import { useSession } from '../auth/session'
import { TransactionList } from '../transactions/TransactionList'

const time = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function SettingsPage() {
  const { user } = useSession()
  const opening = useTransactions({ type: 'opening' })
  const audit = useAudit()

  return (
    <>
      <PageTitle>Pengaturan</PageTitle>
      <div className="space-y-4 lg:max-w-xl">
        <Card title="Akun">
          <p className="break-all text-muted">{user.email}</p>
          <Button variant="secondary" className="mt-4 w-full" onClick={() => void supabase.auth.signOut({ scope: 'local' })}><LogOut size={18} aria-hidden />Keluar akun</Button>
        </Card>
        <Card title="Saldo awal">
          <p className="mb-3 text-sm text-muted">Ketuk untuk mengoreksi. Saldo sekarang ikut dihitung ulang.</p>
          {opening.data ? <TransactionList items={opening.data.pages.flat()} /> : opening.error ? <ErrorNote error={opening.error} /> : <Skeleton className="h-32" />}
        </Card>
        <Card title="Jejak perubahan">
          <p className="mb-3 text-sm text-muted">50 edit dan penghapusan transaksi terakhir.</p>
          {audit.error ? <ErrorNote error={audit.error} /> : !audit.data ? <Skeleton className="h-24" /> : audit.data.length === 0 ? <Empty>Belum ada perubahan.</Empty> : (
            <ul className="divide-y divide-line">
              {audit.data.map(({ id, action, old_data: before, new_data: after, changed_at }) => (
                <li key={id} className="py-3">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0 truncate font-medium">{action === 'delete' ? 'Dihapus' : 'Diubah'}: {before.name}</span>
                    <span className="shrink-0 font-semibold">{after && after.amount !== before.amount ? `${formatRupiah(before.amount)} → ${formatRupiah(after.amount)}` : formatRupiah(before.amount)}</span>
                  </div>
                  <div className="text-sm text-muted">{time.format(new Date(changed_at))}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
