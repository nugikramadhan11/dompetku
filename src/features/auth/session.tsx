import type { Session, User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { storedSession, supabase } from '../../lib/supabase'
import { AuthPage } from './AuthPage'
import { NewPasswordPage } from './NewPasswordPage'

const SessionContext = createContext<{ user: User } | null>(null)

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession harus dipakai di dalam SessionGate')
  return session
}

/** Menampilkan halaman masuk sampai ada sesi. Sesi tersimpan di perangkat dan diperbarui otomatis. */
export function SessionGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(() => storedSession() ?? undefined)
  const [recovering, setRecovering] = useState(false)
  const client = useQueryClient()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') client.clear()
      // SIGNED_OUT: sesi tersimpan sudah dihapus lebih dulu, jadi hasilnya tetap null.
      setSession(next ?? storedSession())
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  if (session === undefined) return null
  if (!session) return <AuthPage />
  if (recovering) return <NewPasswordPage onDone={() => setRecovering(false)} />
  return <SessionContext value={session}>{children}</SessionContext>
}
