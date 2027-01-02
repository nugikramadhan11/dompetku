// Tiruan kecil REST + Auth Supabase di atas dev/pg.mjs. HANYA untuk demo/pengujian lokal:
// token tidak ditandatangani, jadi jangan pernah dipasang di internet.
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { asUser, openDatabase } from './pg.mjs'

const ident = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw new Error(`invalid identifier ${name}`)
  return `"${name}"`
}
const operators = { eq: '=', gte: '>=', lte: '<=' }
const reserved = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

function whereClause(params, values) {
  const test = (column, op, value) => {
    if (!operators[op]) throw new Error(`unsupported operator ${op}`)
    values.push(value)
    return `${ident(column)}::text ${operators[op]} $${values.length}`
  }
  const parts = []
  for (const [key, raw] of params) {
    if (reserved.has(key)) continue
    if (key === 'or') {
      parts.push(`(${raw.slice(1, -1).split(',').map((item) => {
        const [column, op, ...rest] = item.split('.')
        return test(column, op, rest.join('.'))
      }).join(' or ')})`)
    } else {
      const [op, ...rest] = raw.split('.')
      parts.push(test(key, op, rest.join('.')))
    }
  }
  return parts.length ? ` where ${parts.join(' and ')}` : ''
}

const columnList = (params) => {
  const select = params.get('select') ?? '*'
  return select === '*' ? '*' : select.split(',').map(ident).join(',')
}

async function rest(tx, method, table, params, body, prefer) {
  const values = []
  const returning = prefer.includes('return=representation') ? ` returning ${columnList(params)}` : ''
  const rows = async (sql) => {
    if (method !== 'GET' && !returning) return void (await tx.query(sql, values))
    const wrapped = method === 'GET' ? `select coalesce(json_agg(q), '[]')::text as j from (${sql}) q`
      : `with q as (${sql}) select coalesce(json_agg(q), '[]')::text as j from q`
    return JSON.parse((await tx.query(wrapped, values)).rows[0].j)
  }
  if (method === 'GET') {
    let sql = `select ${columnList(params)} from public.${ident(table)}${whereClause(params, values)}`
    if (params.get('order')) {
      sql += ` order by ${params.get('order').split(',').map((o) => {
        const [column, direction] = o.split('.')
        return `${ident(column)} ${direction === 'desc' ? 'desc' : 'asc'}`
      }).join(',')}`
    }
    if (params.get('limit')) sql += ` limit ${Number(params.get('limit'))}`
    if (params.get('offset')) sql += ` offset ${Number(params.get('offset'))}`
    return rows(sql)
  }
  if (method === 'DELETE') return rows(`delete from public.${ident(table)}${whereClause(params, values)}${returning}`)
  const columns = Object.keys(body)
  values.push(...Object.values(body))
  if (method === 'PATCH') {
    const set = columns.map((c, i) => `${ident(c)} = $${i + 1}`).join(',')
    return rows(`update public.${ident(table)} set ${set}${whereClause(params, values)}${returning}`)
  }
  const conflict = prefer.includes('ignore-duplicates') ? ' on conflict (id) do nothing' : prefer.includes('merge-duplicates')
    ? ` on conflict (id) do update set ${columns.map((c) => `${ident(c)} = excluded.${ident(c)}`).join(',')}` : ''
  return rows(`insert into public.${ident(table)} (${columns.map(ident).join(',')}) values (${columns.map((_, i) => `$${i + 1}`).join(',')})${conflict}${returning}`)
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const publicUser = (user) => ({
  id: user.id, email: user.email, aud: 'authenticated', role: 'authenticated',
  app_metadata: {}, user_metadata: {}, created_at: new Date(0).toISOString(),
})
function session(user) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600
  return {
    access_token: `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: user.id, exp: expires_at, role: 'authenticated' })}.demo`,
    token_type: 'bearer', expires_in: 3600, expires_at, refresh_token: user.id, user: publicUser(user),
  }
}
const hash = (password, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(password, salt, 32).toString('hex')}`
const matches = (password, stored) =>
  timingSafeEqual(Buffer.from(hash(password, stored.split(':')[0])), Buffer.from(stored))

async function auth(db, action, method, params, body, userId) {
  const find = async (column, value) => (await db.query(`select * from auth.users where ${column} = $1`, [value])).rows[0]
  if (action === 'signup') {
    if (await find('email', body.email)) throw new Error('User already registered')
    const user = { id: randomUUID(), email: body.email }
    await db.query('insert into auth.users values ($1, $2, $3)', [user.id, user.email, hash(body.password)])
    return session(user)
  }
  if (action === 'token') {
    if (params.get('grant_type') === 'refresh_token') return session(await find('id', body.refresh_token))
    const user = await find('email', body.email)
    if (!user || !matches(body.password, user.password)) throw new Error('Invalid login credentials')
    return session(user)
  }
  if (action === 'user' && method === 'GET') return publicUser(await find('id', userId))
  if (action === 'logout') return null
  throw new Error('Fitur ini tidak tersedia di mode demo')
}

async function storage(tx, method, bucket, name, req, raw) {
  if (method === 'GET') {
    const { rows } = await tx.query('select data from storage.objects where bucket_id = $1 and name = $2', [bucket, name])
    if (!rows.length) throw new Error('Object not found')
    return Buffer.from(rows[0].data)
  }
  if (method === 'DELETE') {
    await tx.query('delete from storage.objects where bucket_id = $1 and name = any($2)', [bucket, JSON.parse(raw).prefixes])
    return []
  }
  const form = await new Response(raw, { headers: { 'content-type': req.headers['content-type'] } }).formData()
  const file = [...form.values()].find((value) => typeof value !== 'string')
  await tx.query(`insert into storage.objects values ($1, $2, $3)
    on conflict (bucket_id, name) do update set data = excluded.data`, [bucket, name, new Uint8Array(await file.arrayBuffer())])
  return { Id: name, Key: `${bucket}/${name}` }
}

export async function startServer({ port = 0, dataDir } = {}) {
  const db = await openDatabase(dataDir)
  const server = createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(data == null ? undefined : JSON.stringify(data))
    }
    try {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const raw = Buffer.concat(chunks)
      const url = new URL(req.url, 'http://localhost')
      const [, area, , name, fn, ...path] = url.pathname.split('/')
      const payload = (req.headers.authorization ?? '').split('.')[1]
      const userId = payload ? JSON.parse(Buffer.from(payload, 'base64url')).sub : null
      if (area === 'storage') {
        const found = await asUser(db, userId, (tx) => storage(tx, req.method, fn, path.join('/'), req, raw))
        if (!Buffer.isBuffer(found)) return reply(200, found)
        res.writeHead(200, { 'content-type': 'image/jpeg' })
        return void res.end(found)
      }
      const body = raw.length ? JSON.parse(raw.toString()) : {}
      if (area === 'auth') return reply(200, await auth(db, name, req.method, url.searchParams, body, userId))
      const data = await asUser(db, userId, async (tx) => {
        if (name !== 'rpc') return rest(tx, req.method, name, url.searchParams, body, req.headers.prefer ?? '')
        const args = Object.keys(body)
        const call = `public.${ident(fn)}(${args.map((a, i) => `${ident(a)} => $${i + 1}`).join(',')})`
        if (fn === 'initialize_ledger' || fn === 'save_receipt') return void (await tx.query(`select ${call}`, Object.values(body)))
        return JSON.parse((await tx.query(`select coalesce(json_agg(q), '[]')::text as j from ${call} q`, Object.values(body))).rows[0].j)
      })
      reply(data === undefined ? 204 : 200, data)
    } catch (error) {
      reply(400, { message: error.message, code: error.code ?? 'demo' })
    }
  })
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  return { url: `http://127.0.0.1:${server.address().port}`, db, close: async () => { server.close(); await db.close() } }
}
