// `npm run demo`: mencoba aplikasi tanpa akun Supabase. Data disimpan di folder .demo-data.
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { startServer } from './server.mjs'

const backend = await startServer({ dataDir: fileURLToPath(new URL('../.demo-data', import.meta.url)) })
process.env.DEMO_BACKEND = backend.url
process.env.VITE_SUPABASE_URL = '/supabase'
process.env.VITE_SUPABASE_KEY = 'demo'
const vite = await createServer({ server: { host: process.env.DEMO_HOST ?? true, port: Number(process.env.PORT ?? 5173) } })
await vite.listen()
vite.printUrls()
