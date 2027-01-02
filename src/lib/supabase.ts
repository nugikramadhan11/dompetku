import { createClient, type Session } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const isConfigured = Boolean(url && key)

const fullUrl = new URL(url || 'http://localhost', window.location.origin)

export const supabase = createClient(fullUrl.href, key || 'belum-diatur')

/**
 * Sesi yang tersimpan di HP, dibaca langsung. Saat offline, Supabase melaporkan "tidak ada sesi" begitu
 * token kedaluwarsa (1 jam) padahal sesinya masih ada; tanpa ini aplikasi akan meminta masuk lagi.
 * Kuncinya adalah kunci bawaan supabase-js.
 */
export function storedSession(): Session | null {
  try {
    const session = JSON.parse(localStorage.getItem(`sb-${fullUrl.hostname.split('.')[0]}-auth-token`) ?? 'null') as Session | null
    return session?.user && session.refresh_token ? session : null
  } catch {
    return null
  }
}
