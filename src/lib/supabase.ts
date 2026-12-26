import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const isConfigured = Boolean(url && key)

export const supabase = createClient(
  new URL(url || 'http://localhost', window.location.origin).href,
  key || 'belum-diatur',
)
