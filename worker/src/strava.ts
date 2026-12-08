import { verifyBearer } from './google'
import { HttpError, json, randomId, seal, unseal, type Env } from './util'

/**
 * Collegamento a Strava (sola lettura): l'atleta autorizza l'app, il Worker tiene i token cifrati e passa all'app
 * solo i dati minimi (elenco attività e giri). Il segreto dell'app Strava resta qui.
 */
export const stravaReady = (env: Env) => !!(env.STRAVA_CLIENT_ID && env.STRAVA_CLIENT_SECRET && env.SESSION_KEY)
/** Nomi (mai i valori) di ciò che manca per attivare Strava: aiuta a capire perché /health dice strava: false. */
export const stravaMissing = (env: Env): string[] => ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'SESSION_KEY'].filter((k) => !env[k as keyof Env])

const API = 'https://www.strava.com/api/v3'
const TTL = 180 * 86_400
const DAY = 86_400

interface Rec { refresh: string; access: string; exp: number; name: string }
const key = (email: string) => `strava:${email}`

const tokenCall = async (env: Env, params: Record<string, string>) => {
  const r = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID!, client_secret: env.STRAVA_CLIENT_SECRET!, ...params }),
  })
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_at?: number; athlete?: { firstname?: string; lastname?: string } }
  return { ok: r.ok, ...j }
}

/** Avvio: l'app (con il suo token Google) chiede l'indirizzo di autorizzazione di Strava. Lo stato lega la risposta all'account. */
export async function stravaConnect(env: Env, req: Request, cors: Record<string, string>, origin: string, validReturn: (v: string | null) => URL): Promise<Response> {
  if (!stravaReady(env)) throw new HttpError(503, 'Strava non configurato')
  const me = await verifyBearer(env, req)
  const b = (await req.json().catch(() => ({}))) as { return?: unknown }
  const ret = validReturn(typeof b.return === 'string' ? b.return : null)
  const state = randomId(24)
  await env.KV.put(`stv:${state}`, JSON.stringify({ email: me.email, ret: ret.toString() }), { expirationTtl: 600 })
  const u = new URL('https://www.strava.com/oauth/authorize')
  u.search = new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID!, redirect_uri: `${origin}/strava/callback`, response_type: 'code', approval_prompt: 'auto', scope: 'activity:read_all', state }).toString()
  return json({ url: u.toString() }, 200, cors)
}

/** Ritorno da Strava (navigazione del browser): scambia il codice e torna all'app con #strava=ok o #strava_error=… */
export async function stravaCallback(env: Env, url: URL): Promise<Response> {
  const state = url.searchParams.get('state') || ''
  const raw = await env.KV.get(`stv:${state}`)
  if (!raw) throw new HttpError(400, 'Richiesta scaduta: riprova dall’app')
  await env.KV.delete(`stv:${state}`)
  const st = JSON.parse(raw) as { email: string; ret: string }
  const ret = new URL(st.ret)
  const back = (frag: string) => { ret.hash = frag; return Response.redirect(ret.toString(), 302) }
  const code = url.searchParams.get('code')
  if (url.searchParams.get('error') || !code) return back('strava_error=denied')
  // l'utente può togliere la spunta alla lettura delle attività: senza non serve a nulla
  if (!(url.searchParams.get('scope') || '').split(',').includes('activity:read_all') && !(url.searchParams.get('scope') || '').split(',').includes('activity:read')) return back('strava_error=scope')
  const t = await tokenCall(env, { grant_type: 'authorization_code', code })
  if (!t.ok || !t.access_token || !t.refresh_token || !t.expires_at) return back('strava_error=exchange')
  const name = [t.athlete?.firstname, t.athlete?.lastname].filter(Boolean).join(' ')
  await env.KV.put(key(st.email), await seal(env, { refresh: t.refresh_token, access: t.access_token, exp: t.expires_at, name } satisfies Rec), { expirationTtl: TTL })
  return back('strava=ok')
}

const load = async (env: Env, email: string): Promise<Rec | null> => {
  const raw = await env.KV.get(key(email))
  return raw ? unseal<Rec>(env, raw) : null
}

/** Token d'accesso valido (Strava li fa scadere dopo 6 ore): si rinnova con quello di rinnovo e si risalva. */
const accessFor = async (env: Env, email: string): Promise<string> => {
  const rec = await load(env, email)
  if (!rec) throw new HttpError(404, 'Strava non collegato')
  if (rec.exp - 60 > Date.now() / 1000) return rec.access
  const t = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: rec.refresh })
  if (!t.ok || !t.access_token || !t.expires_at) { await env.KV.delete(key(email)); throw new HttpError(401, 'Collegamento Strava scaduto: ricollega l’account') }
  await env.KV.put(key(email), await seal(env, { ...rec, access: t.access_token, refresh: t.refresh_token ?? rec.refresh, exp: t.expires_at } satisfies Rec), { expirationTtl: TTL })
  return t.access_token
}

const strava = async <T>(env: Env, email: string, path: string): Promise<T> => {
  const token = await accessFor(env, email)
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${token}` } })
  if (r.status === 401) { await env.KV.delete(key(email)); throw new HttpError(401, 'Collegamento Strava scaduto: ricollega l’account') }
  if (r.status === 429) throw new HttpError(429, 'Strava ha raggiunto il limite di richieste: riprova tra qualche minuto')
  if (!r.ok) throw new HttpError(502, 'Strava non risponde')
  return (await r.json()) as T
}

export async function stravaStatus(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!stravaReady(env)) throw new HttpError(503, 'Strava non configurato')
  const me = await verifyBearer(env, req)
  const rec = await load(env, me.email)
  return json({ connected: !!rec, name: rec?.name ?? '' }, 200, cors)
}

interface RawActivity { id: number; name?: string; sport_type?: string; type?: string; start_date_local?: string; distance?: number; moving_time?: number; elapsed_time?: number }

/** Attività del giorno indicato e di quelli accanto (fuso orario dell'atleta: si usa l'ora locale di Strava). */
export async function stravaActivities(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!stravaReady(env)) throw new HttpError(503, 'Strava non configurato')
  const me = await verifyBearer(env, req)
  const b = (await req.json().catch(() => ({}))) as { date?: unknown }
  const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : ''
  if (!date) throw new HttpError(400, 'Data non valida')
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 1000)
  const list = await strava<RawActivity[]>(env, me.email, `/athlete/activities?after=${day - 2 * DAY}&before=${day + 3 * DAY}&per_page=50`)
  const rows = list.map((a) => ({
    id: a.id, name: (a.name ?? '').slice(0, 80), sport: a.sport_type || a.type || '', date: (a.start_date_local ?? '').slice(0, 16),
    distanceM: Math.round(a.distance ?? 0), movingS: Math.round(a.moving_time ?? 0), elapsedS: Math.round(a.elapsed_time ?? 0),
  })).filter((a) => a.date)
  // prima quelle del giorno richiesto, poi le altre
  rows.sort((a, z) => Number(z.date.startsWith(date)) - Number(a.date.startsWith(date)) || a.date.localeCompare(z.date))
  return json({ activities: rows.slice(0, 30) }, 200, cors)
}

interface RawLap { lap_index?: number; name?: string; distance?: number; moving_time?: number; elapsed_time?: number }

export async function stravaLaps(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!stravaReady(env)) throw new HttpError(503, 'Strava non configurato')
  const me = await verifyBearer(env, req)
  const b = (await req.json().catch(() => ({}))) as { id?: unknown }
  const id = typeof b.id === 'number' && Number.isSafeInteger(b.id) && b.id > 0 ? b.id : 0
  if (!id) throw new HttpError(400, 'Attività non valida')
  const laps = await strava<RawLap[]>(env, me.email, `/activities/${id}/laps`)
  return json({ laps: laps.slice(0, 100).map((l, i) => ({ i: l.lap_index ?? i + 1, name: (l.name ?? '').slice(0, 40), distanceM: Math.round(l.distance ?? 0), movingS: Math.round(l.moving_time ?? 0) })) }, 200, cors)
}

export async function stravaDisconnect(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!stravaReady(env)) throw new HttpError(503, 'Strava non configurato')
  const me = await verifyBearer(env, req)
  try {
    const token = await accessFor(env, me.email)
    await fetch('https://www.strava.com/oauth/deauthorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ access_token: token }) })
  } catch { /* già scollegato o scaduto: si cancella lo stesso */ }
  await env.KV.delete(key(me.email))
  return json({ ok: true }, 200, cors)
}
