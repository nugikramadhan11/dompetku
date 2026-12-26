import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button, ErrorNote, Field } from '../../components/ui'
import { APP_NAME, OWNER } from '../../lib/personal'
import { supabase } from '../../lib/supabase'

type Mode = 'login' | 'signup' | 'forgot'
const copy: Record<Mode, { title: string; submit: string }> = {
  login: { title: `Halo lagi, ${OWNER}`, submit: 'Masuk' },
  signup: { title: 'Buat akun', submit: 'Daftar' },
  forgot: { title: 'Lupa kata sandi', submit: 'Kirim tautan' },
}

export function AuthPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')

  const submit = useMutation({
    mutationFn: async () => {
      setNotice('')
      const redirect = window.location.origin
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
        if (error) throw error
        if (!data.session) setNotice('Cek email kamu dan buka tautan konfirmasinya, lalu masuk di sini.')
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirect })
        if (error) throw error
        setNotice('Jika email itu terdaftar, tautan untuk mengganti kata sandi sudah dikirim.')
      }
    },
  })
  const change = (next: Mode) => { setMode(next); setNotice(''); submit.reset() }
  const link = 'min-h-11 font-semibold text-teal-700'

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-6 flex items-center gap-3"><img src="/icon.svg" alt="" className="size-11 rounded-xl" /><span className="text-xl font-bold">{APP_NAME}</span></div>
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); if (!submit.isPending) submit.mutate() }} className="card space-y-4 p-5">
        <h1 className="text-xl font-bold">{copy[mode].title}</h1>
        <Field label="Email"><input className="field" type="email" name="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {mode !== 'forgot' && (
          <Field label={mode === 'signup' ? 'Kata sandi (minimal 8 karakter)' : 'Kata sandi'}>
            <input className="field" type="password" name="password" required minLength={mode === 'signup' ? 8 : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        <ErrorNote error={submit.error} />
        {notice && <p role="status" className="rounded-xl bg-teal-50 p-3.5 text-sm text-teal-800">{notice}</p>}
        <Button type="submit" className="w-full" disabled={submit.isPending}>{submit.isPending ? 'Sebentar…' : copy[mode].submit}</Button>
      </form>
      <div className="mt-3 flex justify-between px-1">
        {mode === 'login' ? (
          <>
            <button type="button" className={link} onClick={() => change('signup')}>Buat akun</button>
            <button type="button" className={link} onClick={() => change('forgot')}>Lupa kata sandi?</button>
          </>
        ) : <button type="button" className={link} onClick={() => change('login')}>Kembali ke halaman masuk</button>}
      </div>
    </main>
  )
}
