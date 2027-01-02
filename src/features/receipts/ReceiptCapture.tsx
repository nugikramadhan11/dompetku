import { Camera, ImageUp, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AmountInput } from '../../components/AmountInput'
import { ErrorNote } from '../../components/ui'
import { today } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import { parseReceipt, type ParsedReceipt } from '../../lib/receipt'
import type { ReceiptItem } from '../../lib/types'
import { compressPhoto, readText } from './scan'

export interface ReceiptDraft {
  photo: Blob
  items: ReceiptItem[]
}

export function usePhotoUrl(photo: Blob | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!photo) return setUrl(undefined)
    const next = URL.createObjectURL(photo)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [photo])
  return url
}

interface Props {
  draft: ReceiptDraft | null
  amount: number
  onDraft: (draft: ReceiptDraft | null) => void
  onParsed: (parsed: ParsedReceipt) => void
  onBusy: (busy: boolean) => void
}

const pickClass = 'flex min-h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-teal-tint px-3 font-semibold text-teal-dark transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50'

export function ReceiptCapture({ draft, amount, onDraft, onParsed, onBusy }: Props) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const scanId = useRef(0)
  const [progress, setProgress] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<unknown>(null)
  const url = usePhotoUrl(draft?.photo)
  // Formulir ditutup di tengah jalan: hasil bacanya diabaikan.
  useEffect(() => () => { scanId.current++ }, [])

  const scan = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const current = ++scanId.current
    const stale = () => current !== scanId.current
    setError(null); setNote(''); setProgress(0); onBusy(true)
    try {
      const photo = await compressPhoto(file)
      if (stale()) return
      onDraft({ photo, items: [] })
      const parsed = parseReceipt(await readText(file, (p) => { if (!stale()) setProgress(p) }), today())
      if (stale()) return
      onDraft({ photo, items: parsed.items })
      onParsed(parsed)
      setNote(parsed.total ? 'Sudah diisi dari nota. Cek dulu sebelum disimpan.' : 'Totalnya tidak terbaca. Isi nominal sendiri, fotonya tetap disimpan.')
    } catch (failure) {
      if (!stale()) setError(failure)
    } finally {
      if (!stale()) { setProgress(null); onBusy(false) }
    }
  }

  const remove = () => { scanId.current++; setProgress(null); setNote(''); setError(null); onBusy(false); onDraft(null) }
  const setItem = (index: number, patch: Partial<ReceiptItem>) =>
    draft && onDraft({ ...draft, items: draft.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) })
  const sum = draft?.items.reduce((total, item) => total + item.amount, 0) ?? 0

  return (
    <div className="space-y-3">
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Kamera nota" onChange={(e) => void scan(e)} />
      <input ref={gallery} type="file" accept="image/*" hidden aria-label="Galeri nota" onChange={(e) => void scan(e)} />
      {!draft ? (
        <div className="flex gap-2">
          <button type="button" disabled={progress !== null} onClick={() => camera.current!.click()} className={pickClass}><Camera size={20} aria-hidden />Foto nota</button>
          <button type="button" disabled={progress !== null} onClick={() => gallery.current!.click()} className={pickClass}><ImageUp size={20} aria-hidden />Dari galeri</button>
        </div>
      ) : (
        <div className="rounded-2xl border border-line p-3">
          <div className="flex items-center gap-3">
            <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-canvas">
              {url && <img src={url} alt="Foto nota" className="size-full object-cover" />}
              {progress !== null && <span aria-hidden className="scan-line" />}
            </div>
            <div className="min-w-0 flex-1" role="status">
              {progress !== null
                ? <><div className="font-semibold">Membaca nota… {progress}%</div><div className="text-sm text-muted">Dibaca di HP ini, tunggu sebentar.</div></>
                : <div className="text-sm">{note || 'Foto nota terlampir.'}</div>}
            </div>
            <button type="button" aria-label="Lepas nota" onClick={remove} className="-mr-1 grid size-11 shrink-0 place-items-center self-start rounded-full text-muted hover:bg-yale-tint"><X size={20} /></button>
          </div>
          {progress === null && (
            <div className="mt-3 border-t border-line pt-3">
              <div className="mb-2 text-sm font-medium text-muted">Barang ({draft.items.length})</div>
              <ul className="space-y-2">
                {draft.items.map((item, index) => (
                  <li key={index} className="grid grid-cols-[1fr_8.5rem_2.25rem] items-center gap-1.5">
                    <input className="field !px-3" aria-label={`Nama barang ${index + 1}`} maxLength={80} value={item.name} placeholder="Nama barang" onChange={(e) => setItem(index, { name: e.target.value })} />
                    <AmountInput label={`Harga barang ${index + 1}`} value={item.amount} onChange={(value) => setItem(index, { amount: value })} />
                    <button type="button" aria-label={`Hapus barang ${index + 1}`} onClick={() => onDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) })} className="grid h-11 place-items-center rounded-full text-muted hover:bg-yale-tint"><X size={18} /></button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => onDraft({ ...draft, items: [...draft.items, { name: '', qty: 1, amount: 0 }] })} className="mt-1 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal"><Plus size={17} aria-hidden />Tambah barang</button>
              {draft.items.length > 0 && sum !== amount && (
                <p className="text-sm text-muted">Jumlah barang {formatRupiah(sum)}, beda dengan nominal {formatRupiah(amount)}. Wajar kalau ada diskon atau pajak.</p>
              )}
            </div>
          )}
        </div>
      )}
      <ErrorNote error={error} />
    </div>
  )
}
