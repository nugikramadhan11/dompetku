import type { ReactNode } from 'react'
import { APP_NAME } from '../lib/personal'

/** Halaman sebelum masuk aplikasi: judul di bidang biru, formulir di lembar putih. */
export function WelcomeShell({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col grad-brand sm:justify-center sm:py-8">
      <header className="mx-auto w-full max-w-md px-5 pb-8 pt-[max(2.5rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center gap-3 font-semibold"><img src="/icon.svg" alt="" className="size-11 rounded-xl ring-1 ring-white/25" />{APP_NAME}</div>
        <h1 className="mt-10 text-3xl font-bold tracking-tight">{title}</h1>
        {intro && <p className="mt-2 text-pretty text-yale-soft">{intro}</p>}
      </header>
      <div className="mx-auto w-full max-w-md flex-1 rounded-t-[2rem] bg-white px-5 pb-8 pt-7 sm:flex-none sm:rounded-[2rem]">{children}</div>
    </main>
  )
}
