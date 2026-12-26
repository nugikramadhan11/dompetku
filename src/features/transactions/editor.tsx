import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Toast } from '../../components/Toast'
import type { EntryType, Transaction, WalletKind } from '../../lib/types'
import { TransactionForm } from './TransactionForm'

export interface Preset {
  type: EntryType
  wallet: WalletKind
}

interface Editor {
  openNew: (preset?: Partial<Preset>) => void
  openEdit: (transaction: Transaction) => void
}

const EditorContext = createContext<Editor | null>(null)

export function useEditor(): Editor {
  const editor = useContext(EditorContext)
  if (!editor) throw new Error('useEditor harus dipakai di dalam EditorProvider')
  return editor
}

type State = { preset: Preset; transaction?: undefined } | { transaction: Transaction; preset?: undefined }

/** Satu formulir transaksi yang bisa dibuka dari halaman mana pun. */
export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null)
  const [message, setMessage] = useState('')
  const clearMessage = useCallback(() => setMessage(''), [])
  const close = useCallback(() => setState(null), [])
  const editor = useMemo<Editor>(() => ({
    openNew: (preset) => setState({ preset: { type: 'expense', wallet: 'daily', ...preset } }),
    openEdit: (transaction) => setState({ transaction }),
  }), [])

  return (
    <EditorContext value={editor}>
      {children}
      {state && <TransactionForm {...state} onClose={close} onSaved={setMessage} />}
      <div role="status">{message && <Toast message={message} onDone={clearMessage} />}</div>
    </EditorContext>
  )
}
