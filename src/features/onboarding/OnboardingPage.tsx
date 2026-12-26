import { useState, type FormEvent } from 'react'
import { useLedgerMutation } from '../../api/hooks'
import { initializeLedger } from '../../api/ledger'
import { AmountInput } from '../../components/AmountInput'
import { Button, ErrorNote, Field } from '../../components/ui'
import { today } from '../../lib/date'
import { formatRupiah } from '../../lib/money'
import { OWNER } from '../../lib/personal'

export function OnboardingPage() {
  const [savings, setSavings] = useState(4_000_000)
  const [daily, setDaily] = useState(700_000)
  const start = useLedgerMutation(() => initializeLedger(savings, daily, today()))
  const submit = (event: FormEvent) => { event.preventDefault(); if (!start.isPending) start.mutate(undefined) }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
      <p className="mb-1 font-semibold text-teal-700">Halo, {OWNER}</p>
      <h1 className="text-2xl font-bold">Cocokkan saldo awal</h1>
      <p className="mt-2 text-muted">Hitung uangmu sekali ini saja. Setelah itu aplikasi yang menghitung dari setiap transaksi.</p>
      <form onSubmit={submit} className="card mt-6 space-y-4 p-5">
        <Field label="Tabungan"><AmountInput label="Tabungan" value={savings} onChange={setSavings} /></Field>
        <Field label="Uang jajan"><AmountInput label="Uang jajan" value={daily} onChange={setDaily} /></Field>
        <div className="flex justify-between border-t border-line pt-4"><span className="text-muted">Total</span><span className="font-bold">{formatRupiah(savings + daily)}</span></div>
        <ErrorNote error={start.error} />
        <Button type="submit" className="w-full" disabled={start.isPending}>{start.isPending ? 'Menyiapkan…' : 'Mulai'}</Button>
      </form>
    </main>
  )
}
