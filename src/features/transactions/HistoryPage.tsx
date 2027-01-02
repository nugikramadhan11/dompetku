import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useCategories, useTransactions, useWallets } from '../../api/hooks'
import type { TxFilters } from '../../api/ledger'
import { Button, Card, Empty, ErrorNote, Field, PageTitle, Skeleton } from '../../components/ui'
import type { TxType } from '../../lib/types'
import { PendingList } from './PendingList'
import { TransactionList, typeLabels } from './TransactionList'

export function HistoryPage() {
  const [filters, setFilters] = useState<TxFilters>({})
  const [open, setOpen] = useState(false)
  const list = useTransactions(filters)
  const wallets = useWallets().data ?? []
  const categories = useCategories().data ?? []
  const items = list.data?.pages.flat() ?? []
  const active = Object.values(filters).filter(Boolean).length
  const update = (patch: TxFilters) => setFilters((current) => ({ ...current, ...patch }))
  const typeOf = (categoryId?: string) => categories.find((c) => c.id === categoryId)?.type

  return (
    <>
      <PageTitle action={
        <Button variant="onDark" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
          <SlidersHorizontal size={18} aria-hidden />Filter{active > 0 && ` (${active})`}
        </Button>
      }>Riwayat</PageTitle>
      <div className="space-y-4">
        {open && (
          <div id="filters" className="card grid grid-cols-2 gap-3 p-4 lg:grid-cols-5">
            <Field label="Dari tanggal"><input type="date" className="field" value={filters.from ?? ''} max={filters.to} onChange={(e) => update({ from: e.target.value })} /></Field>
            <Field label="Sampai tanggal"><input type="date" className="field" value={filters.to ?? ''} min={filters.from} onChange={(e) => update({ to: e.target.value })} /></Field>
            <Field label="Jenis">
              <select className="field" value={filters.type ?? ''} onChange={(e) => {
                const type = (e.target.value || undefined) as TxType | undefined
                update({ type, categoryId: type && typeOf(filters.categoryId) !== type ? undefined : filters.categoryId })
              }}>
                <option value="">Semua</option>
                {Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Sumber dana">
              <select className="field" value={filters.walletId ?? ''} onChange={(e) => update({ walletId: e.target.value })}>
                <option value="">Semua</option>
                {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </Field>
            <div className="col-span-2 lg:col-span-1">
              <Field label="Kategori">
                <select className="field" value={filters.categoryId ?? ''} onChange={(e) => update({ categoryId: e.target.value })}>
                  <option value="">Semua</option>
                  {(['expense', 'income'] as const).filter((t) => !filters.type || filters.type === t).map((type) => (
                    <optgroup key={type} label={typeLabels[type]}>
                      {categories.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Field>
            </div>
            {active > 0 && <Button variant="secondary" className="col-span-full" onClick={() => setFilters({})}>Hapus semua filter</Button>}
          </div>
        )}
        <PendingList />
        <Card>
          {list.isPending ? <Skeleton className="h-72" />
            : list.error && !items.length ? <ErrorNote error={list.error} onRetry={() => void list.refetch()} />
            : items.length ? <TransactionList items={items} />
            : <Empty>{active ? 'Tidak ada transaksi yang cocok dengan filter ini.' : 'Belum ada transaksi.'}</Empty>}
          {list.hasNextPage && (
            <Button variant="secondary" className="mt-4 w-full" disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
              {list.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
            </Button>
          )}
        </Card>
      </div>
    </>
  )
}
