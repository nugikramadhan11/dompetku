import { ArrowRight, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useCategories, useLedgerMutation, useReceipt, useWallets } from '../../api/hooks'
import { createTransaction, createWithReceipt, deleteTransaction, updateTransaction } from '../../api/ledger'
import { AmountInput } from '../../components/AmountInput'
import { categoryIcon } from '../../components/icons'
import { Sheet } from '../../components/Sheet'
import { Button, ErrorNote, Field, Segmented, Skeleton } from '../../components/ui'
import { today } from '../../lib/date'
import { isNetworkError } from '../../lib/errors'
import { newId } from '../../lib/id'
import { effectOn, previewBalance } from '../../lib/ledger'
import { formatRupiah } from '../../lib/money'
import { keepPhoto } from '../../lib/photoStore'
import { useHiddenBalance } from '../../lib/privacy'
import { enqueue } from '../../lib/queue'
import type { ParsedReceipt } from '../../lib/receipt'
import type { Category, EntryType, Transaction, TxInput, Wallet } from '../../lib/types'
import { useSession } from '../auth/session'
import { ReceiptCapture, type ReceiptDraft } from '../receipts/ReceiptCapture'
import { ReceiptView } from '../receipts/ReceiptView'
import type { Preset } from './editor'

type Props = { onClose: () => void; onSaved: (message: string) => void } & (
  | { transaction: Transaction; preset?: undefined }
  | { preset: Preset; transaction?: undefined }
)

const typeOptions: { value: EntryType; label: string }[] = [
  { value: 'expense', label: 'Keluar' },
  { value: 'income', label: 'Masuk' },
  { value: 'transfer', label: 'Transfer' },
]

/** Batas menunggu sebelum transaksi dipindah ke antrean offline (sinyal ada, internet mati). */
const SAVE_TIMEOUT = 10_000
const UPLOAD_TIMEOUT = 30_000

const withTimeout = <T,>(work: Promise<T>, limit: number) => {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([work, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), limit) })])
    .finally(() => clearTimeout(timer))
}

export function TransactionForm(props: Props) {
  const wallets = useWallets()
  const categories = useCategories()
  const title = !props.transaction ? 'Catat transaksi' : props.transaction.type === 'opening' ? 'Ubah saldo awal' : 'Ubah transaksi'
  return (
    <Sheet title={title} onClose={props.onClose}>
      {wallets.data && categories.data ? (
        <Form {...props} wallets={wallets.data} categories={categories.data} />
      ) : wallets.error || categories.error ? (
        <ErrorNote error={wallets.error ?? categories.error} onRetry={() => { void wallets.refetch(); void categories.refetch() }} />
      ) : (
        <Skeleton className="h-96" />
      )}
    </Sheet>
  )
}

function Form({ transaction, preset, wallets, categories, onClose, onSaved }: Props & { wallets: Wallet[]; categories: Category[] }) {
  const [id] = useState(() => transaction?.id ?? newId())
  const [type, setType] = useState(transaction?.type ?? preset!.type)
  const [amount, setAmount] = useState(transaction?.amount ?? 0)
  const [walletId, setWalletId] = useState(transaction?.wallet_id ?? wallets.find((w) => w.kind === preset!.wallet)!.id)
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? null)
  const [name, setName] = useState(transaction?.name ?? '')
  const [description, setDescription] = useState(transaction?.description ?? '')
  const [date, setDate] = useState(transaction?.occurred_on ?? today())
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [draftReceipt, setDraftReceipt] = useState<ReceiptDraft | null>(null)
  const [scanning, setScanning] = useState(false)
  const { user } = useSession()
  const receipt = useReceipt(transaction?.type === 'expense' ? transaction.id : undefined)

  /** Mengembalikan 'queued' bila transaksi baru disimpan di HP dulu karena tidak ada internet. */
  const save = useLedgerMutation(async (input: TxInput): Promise<'saved' | 'queued'> => {
    if (transaction) { await updateTransaction(id, input); return 'saved' }
    const receipt = input.type === 'expense' && draftReceipt
      ? { photo: draftReceipt.photo, items: draftReceipt.items.map((item) => ({ ...item, name: item.name.trim() })).filter((item) => item.name) }
      : null
    try {
      if (!navigator.onLine) throw new Error('network')
      await (receipt ? withTimeout(createWithReceipt(user.id, id, input, receipt), UPLOAD_TIMEOUT) : withTimeout(createTransaction(id, input), SAVE_TIMEOUT))
      return 'saved'
    } catch (error) {
      if (!isNetworkError(error)) throw error
      const short = wallets.find((w) => previewBalance(w, input) < 0 && effectOn(w.id, input) < 0)
      if (short) throw new Error(`INSUFFICIENT_BALANCE:${short.kind}`)
      if (receipt) await keepPhoto(id, receipt.photo)
      enqueue(user.id, { id, input, items: receipt?.items })
      return 'queued'
    }
  })
  const remove = useLedgerMutation(deleteTransaction)
  const { hidden } = useHiddenBalance()
  const busy = save.isPending || remove.isPending

  const wallet = wallets.find((w) => w.id === walletId)!
  const target = wallets.find((w) => w.id !== walletId)!
  const options = categories.filter((c) => c.type === type)
  const category = options.find((c) => c.id === categoryId)
  const fallbackName = type === 'transfer' ? `${wallet.name} ke ${target.name}` : (category?.name ?? '')

  const draft: TxInput = {
    type, amount, occurred_on: date, wallet_id: walletId,
    to_wallet_id: type === 'transfer' ? target.id : null,
    category_id: category?.id ?? null,
    name: name.trim() || fallbackName,
    description: description.trim(),
  }
  const affected = wallets.filter((w) => effectOn(w.id, draft) !== 0 || (transaction && effectOn(w.id, transaction) !== 0))
  const needsCategory = type === 'income' || type === 'expense'
  const ready = (amount > 0 || type === 'opening') && (!needsCategory || category) && date && date <= today() && draft.name && !scanning

  // Dihitung saat tombol ditekan; tidak menyebut angka bila saldo sedang disembunyikan.
  const savedMessage = hidden ? 'Tersimpan.' : `Tersimpan. ${affected.map((w) => `${w.name} ${formatRupiah(previewBalance(w, draft, transaction))}`).join(', ')}`

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !busy) save.mutate(draft, { onSuccess: (result) => { onSaved(result === 'queued' ? 'Disimpan di HP. Terkirim otomatis saat ada internet.' : savedMessage); onClose() } })
  }

  // Nama bawaan ikut berubah saat tipe/dompet diganti; nama yang diketik sendiri tetap.
  const clearDefaultName = () => { if (name.trim() === fallbackName) setName('') }

  // Hanya mengisi yang benar-benar terbaca; isian lain tidak disentuh.
  const fillFrom = (parsed: ParsedReceipt) => {
    if (parsed.total) setAmount(parsed.total)
    if (parsed.date) setDate(parsed.date)
    if (parsed.store) setName(parsed.store)
    const guess = options.find((c) => c.icon === parsed.category)
    if (guess) setCategoryId(guess.id)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {type !== 'opening' && (
        <Segmented label="Jenis transaksi" value={type} options={typeOptions} onChange={(next) => { clearDefaultName(); setType(next) }} />
      )}
      {!transaction && type === 'expense' && (
        <ReceiptCapture draft={draftReceipt} amount={amount} onDraft={setDraftReceipt} onParsed={fillFrom} onBusy={setScanning} />
      )}
      <AmountInput large label="Nominal" value={amount} onChange={setAmount} autoFocus={!transaction} />

      {type === 'transfer' ? (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-line p-3 text-center">
          <div><div className="text-sm text-muted">Dari</div><div className="font-semibold">{wallet.name}</div></div>
          <button type="button" aria-label="Tukar arah transfer" onClick={() => { clearDefaultName(); setWalletId(target.id) }} className="grid size-11 place-items-center rounded-full bg-teal-tint text-teal">
            <ArrowRight size={20} />
          </button>
          <div><div className="text-sm text-muted">Ke</div><div className="font-semibold">{target.name}</div></div>
        </div>
      ) : type !== 'opening' && (
        <div>
          <div className="mb-1.5 text-sm font-medium text-muted">{type === 'expense' ? 'Bayar dari' : 'Masuk ke'}</div>
          <Segmented label="Sumber dana" value={walletId} onChange={setWalletId} options={wallets.map((w) => ({ value: w.id, label: w.name }))} />
        </div>
      )}

      {needsCategory && (
        <div role="group" aria-label="Kategori">
          <div className="mb-1.5 text-sm font-medium text-muted">Kategori</div>
          <div className="grid grid-cols-4 gap-x-1 gap-y-2">
            {options.map((c) => {
              const Icon = categoryIcon(c.icon)
              return (
                <button key={c.id} type="button" aria-pressed={c.id === categoryId} onClick={() => { clearDefaultName(); setCategoryId(c.id) }}
                  className="group flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-1.5 text-center text-xs font-medium leading-tight aria-pressed:font-bold aria-pressed:text-teal-dark">
                  <span className="grid size-12 place-items-center rounded-full bg-teal-tint text-teal transition-colors group-aria-pressed:bg-teal group-aria-pressed:text-white"><Icon size={22} aria-hidden /></span>
                  {c.name}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Nama (opsional)">
          <input className="field" maxLength={80} value={name} placeholder={fallbackName || 'Mis. Nasi goreng'} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Tanggal">
          <input className="field" type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <Field label="Deskripsi (opsional)">
        <input className="field" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      {receipt.data && <ReceiptView receipt={receipt.data} />}

      <div className="sticky bottom-0 -mx-1 space-y-3 border-t border-line bg-white px-1 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {affected.length > 0 && (
        <dl className="space-y-1 text-[15px]">
          {affected.map((w) => {
            const after = previewBalance(w, draft, transaction)
            return (
              <div key={w.id} className="flex justify-between gap-3">
                <dt className="text-muted">Saldo {w.name} nanti</dt>
                <dd className={`font-semibold ${after < 0 ? 'text-danger' : ''}`}>{after < 0 ? `Kurang ${formatRupiah(-after)}` : formatRupiah(after)}</dd>
              </div>
            )
          })}
        </dl>
      )}
      <ErrorNote error={save.error ?? remove.error} />

      <div className="flex gap-2">
        {transaction && type !== 'opening' && transaction.type !== 'opening' && (
          <Button variant="danger" disabled={busy} onClick={() => (confirmDelete ? remove.mutate({ id, photoPath: receipt.data?.photo_path }, { onSuccess: () => { onSaved('Transaksi dihapus, saldo sudah dihitung ulang.'); onClose() } }) : setConfirmDelete(true))}>
            <Trash2 size={18} aria-hidden />{confirmDelete ? 'Yakin hapus?' : 'Hapus'}
          </Button>
        )}
        <Button type="submit" disabled={!ready || busy} className="flex-1">{save.isPending ? 'Menyimpan…' : 'Simpan'}</Button>
      </div>
      </div>
    </form>
  )
}
