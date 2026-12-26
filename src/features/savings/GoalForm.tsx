import { useState, type FormEvent } from 'react'
import { useLedgerMutation } from '../../api/hooks'
import { createGoal, deleteGoal, updateGoal, type GoalInput } from '../../api/ledger'
import { AmountInput } from '../../components/AmountInput'
import { Sheet } from '../../components/Sheet'
import { Button, ErrorNote, Field } from '../../components/ui'
import { newId } from '../../lib/id'
import type { Goal } from '../../lib/types'

export function GoalForm({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const [id] = useState(() => goal?.id ?? newId())
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal?.target_amount ?? 0)
  const [date, setDate] = useState(goal?.target_date ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const save = useLedgerMutation((input: GoalInput) => (goal ? updateGoal(id, input) : createGoal(id, input)))
  const remove = useLedgerMutation(deleteGoal)
  const busy = save.isPending || remove.isPending
  const ready = name.trim() && target > 0

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !busy) save.mutate({ name: name.trim(), target_amount: target, target_date: date || null }, { onSuccess: onClose })
  }

  return (
    <Sheet title={goal ? 'Ubah target' : 'Target baru'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Field label="Nama target"><input className="field" maxLength={60} value={name} placeholder="Mis. Laptop baru" onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Jumlah yang ingin dicapai"><AmountInput label="Jumlah yang ingin dicapai" value={target} onChange={setTarget} /></Field>
        <Field label="Tenggat (opsional)"><input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <ErrorNote error={save.error ?? remove.error} />
        <div className="flex gap-2">
          {goal && (
            <Button variant="danger" disabled={busy} onClick={() => (confirmDelete ? remove.mutate(id, { onSuccess: onClose }) : setConfirmDelete(true))}>
              {confirmDelete ? 'Yakin hapus?' : 'Hapus'}
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={!ready || busy}>Simpan</Button>
        </div>
      </form>
    </Sheet>
  )
}
