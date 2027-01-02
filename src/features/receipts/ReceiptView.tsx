import { useState } from 'react'
import { usePhoto } from '../../api/hooks'
import { ErrorNote, Skeleton } from '../../components/ui'
import { formatRupiah } from '../../lib/money'
import type { Receipt } from '../../lib/types'
import { usePhotoUrl } from './ReceiptCapture'

/** Nota yang sudah tersimpan: rincian barang dan foto yang bisa dibesarkan. */
export function ReceiptView({ receipt }: { receipt: Receipt }) {
  const [large, setLarge] = useState(false)
  const photo = usePhoto(receipt.photo_path)
  const url = usePhotoUrl(photo.data)
  return (
    <section aria-label="Nota" className="rounded-2xl border border-line p-3">
      <div className="mb-2 text-sm font-medium text-muted">Nota</div>
      {photo.error ? <ErrorNote error={photo.error} onRetry={() => void photo.refetch()} /> : !url ? <Skeleton className="h-28" /> : (
        <button type="button" aria-expanded={large} aria-label={large ? 'Kecilkan foto nota' : 'Besarkan foto nota'} onClick={() => setLarge(!large)} className="block w-full overflow-hidden rounded-xl bg-canvas">
          <img src={url} alt="Foto nota" className={large ? 'w-full' : 'h-28 w-full object-cover object-top'} />
        </button>
      )}
      {receipt.items.length > 0 && (
        <ul className="mt-2 divide-y divide-line text-[15px]">
          {receipt.items.map((item, index) => (
            <li key={index} className="flex justify-between gap-3 py-2">
              <span className="min-w-0">{item.name}{item.qty > 1 && <span className="text-muted"> × {item.qty}</span>}</span>
              <span className="shrink-0 font-semibold tabular-nums">{formatRupiah(item.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
