import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, ErrorNote, Field } from '../../components/ui'
import { supabase } from '../../lib/supabase'

export function NewPasswordPage({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
    },
    onSuccess: onDone,
  })
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <form onSubmit={(event) => { event.preventDefault(); save.mutate() }} className="card space-y-4 p-5">
        <h1 className="text-xl font-bold">Kata sandi baru</h1>
        <Field label="Minimal 8 karakter"><input className="field" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorNote error={save.error} />
        <Button type="submit" className="w-full" disabled={save.isPending}>Simpan</Button>
      </form>
    </main>
  )
}
