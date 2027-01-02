import { CloudOff, ReceiptText, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useQueue } from '../../api/hooks'
import { useSync } from '../../api/sync'
import { Card } from '../../components/ui'
import { formatDayHeading } from '../../lib/date'
import { formatRupiah } from '../../lib/money'

/** Transaksi yang dicatat saat offline dan belum sampai ke server. */
export function PendingList() {
  const queue = useQueue()
  const { retry, discard } = useSync()
  const [confirming, setConfirming] = useState<string | null>(null)
  if (!queue.length) return null
  return (
    <Card title="Menunggu terkirim">
      <ul className="divide-y divide-line">
        {queue.map(({ id, input, items, error }) => (
          <li key={id} className="py-2">
            <div className="flex min-h-12 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-yale-tint text-yale"><CloudOff size={19} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-medium"><span className="truncate">{input.name}</span>{items && <ReceiptText size={15} className="shrink-0 text-teal" role="img" aria-label="Ada nota" />}</span>
                <span className="block text-sm text-muted">{formatDayHeading(input.occurred_on)}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{input.type === 'income' ? '+' : input.type === 'expense' ? '−' : ''}{formatRupiah(input.amount)}</span>
              <button type="button" aria-label={confirming === id ? `Yakin hapus ${input.name}?` : `Hapus ${input.name}`}
                onClick={() => (confirming === id ? discard(id) : setConfirming(id))}
                className="-mr-2 grid h-11 min-w-11 place-items-center rounded-full px-2 text-sm font-semibold text-danger hover:bg-danger-soft">
                {confirming === id ? 'Yakin?' : <Trash2 size={18} aria-hidden />}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-1 rounded-xl bg-danger-soft p-3 text-sm text-danger">
                {error}
                <button type="button" onClick={() => retry(id)} className="ml-2 min-h-8 font-semibold underline">Coba lagi</button>
              </p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
