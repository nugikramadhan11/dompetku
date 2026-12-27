import { useState, type FormEvent } from 'react'
import { useLedgerMutation } from '../../api/hooks'
import { initializeLedger } from '../../api/ledger'
import { AmountInput } from '../../components/AmountInput'
import { WelcomeShell } from '../../components/WelcomeShell'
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
    <WelcomeShell title="Cocokkan saldo awal" intro={`Halo, ${OWNER}. Hitung uangmu sekali ini saja. Setelah itu aplikasi yang menghitung dari setiap transaksi.`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tabungan"><AmountInput label="Tabungan" value={savings} onChange={setSavings} /></Field>
        <Field label="Uang jajan"><AmountInput label="Uang jajan" value={daily} onChange={setDaily} /></Field>
        <div className="flex justify-between border-t border-line pt-4"><span className="text-muted">Total</span><span className="font-bold">{formatRupiah(savings + daily)}</span></div>
        <ErrorNote error={start.error} />
        <Button type="submit" className="w-full" disabled={start.isPending}>{start.isPending ? 'Menyiapkan…' : 'Mulai'}</Button>
      </form>
    </WelcomeShell>
  )
}
