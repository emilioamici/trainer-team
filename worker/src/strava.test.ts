import { randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from './index'

const ORIGIN = 'https://app.github.io'
const CLIENT = 'cid.apps.googleusercontent.com'
class FakeKV {
  m = new Map<string, string>()
  async get(k: string) { return this.m.get(k) ?? null }
  async put(k: string, v: string) { this.m.set(k, v) }
  async delete(k: string) { this.m.delete(k) }
}
const mkEnv = (extra: Record<string, string> = {}) => ({
  KV: new FakeKV(), GOOGLE_CLIENT_ID: CLIENT, GOOGLE_CLIENT_SECRET: 's', SESSION_KEY: randomBytes(32).toString('base64url'),
  ALLOWED_ORIGINS: ORIGIN, STRAVA_CLIENT_ID: '123', STRAVA_CLIENT_SECRET: 'sec', ...extra,
}) as never as Parameters<typeof worker.fetch>[1] & { KV: FakeKV }

let calls: { url: string; auth: string; body: string }[]
let tokenExp = Math.floor(Date.now() / 1000) + 21600
let activitiesStatus = 200

beforeEach(() => {
  calls = []; tokenExp = Math.floor(Date.now() / 1000) + 21600; activitiesStatus = 200
  vi.stubGlobal('fetch', async (input: string | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization?.replace('Bearer ', '') ?? ''
    calls.push({ url, auth, body: String(init?.body ?? '') })
    if (url.startsWith('https://oauth2.googleapis.com/tokeninfo')) return Response.json({ aud: CLIENT, scope: 'https://www.googleapis.com/auth/drive.file', expires_in: '3000' })
    if (url.startsWith('https://www.googleapis.com/drive/v3/about')) return Response.json({ user: { emailAddress: auth.replace('tok-', '') + '@x.it' } })
    if (url === 'https://www.strava.com/oauth/token') {
      const p = new URLSearchParams(String(init?.body))
      return Response.json({ access_token: p.get('grant_type') === 'refresh_token' ? 'acc-new' : 'acc-1', refresh_token: 'ref-1', expires_at: tokenExp, athlete: { firstname: 'Anna', lastname: 'Rossi' } })
    }
    if (url.startsWith('https://www.strava.com/api/v3/athlete/activities')) {
      if (activitiesStatus !== 200) return new Response('{}', { status: activitiesStatus })
      return Response.json([
        { id: 1, name: 'Corsa serale', sport_type: 'Run', start_date_local: '2026-03-03T18:30:00Z', distance: 8000.4, moving_time: 2400, elapsed_time: 2500 },
        { id: 2, name: 'Ripetute', sport_type: 'Run', start_date_local: '2026-03-02T07:00:00Z', distance: 10000, moving_time: 3000, elapsed_time: 3300 },
      ])
    }
    if (url.startsWith('https://www.strava.com/api/v3/activities/2/laps')) return Response.json([{ lap_index: 1, name: 'Lap 1', distance: 2000, moving_time: 700 }, { lap_index: 2, distance: 800, moving_time: 190 }])
    if (url === 'https://www.strava.com/oauth/deauthorize') return Response.json({})
    throw new Error('fetch non previsto: ' + url)
  })
})
afterEach(() => vi.unstubAllGlobals())

const post = (env: ReturnType<typeof mkEnv>, path: string, body: unknown = {}, token = 'tok-anna') =>
  worker.fetch(new Request('https://w.dev' + path, { method: 'POST', headers: { origin: ORIGIN, authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body) }), env)
const callback = (env: ReturnType<typeof mkEnv>, state: string, extra = 'scope=read,activity:read_all&code=abc') =>
  worker.fetch(new Request(`https://w.dev/strava/callback?state=${state}&${extra}`), env)

const connect = async (env: ReturnType<typeof mkEnv>) => {
  const r = await post(env, '/strava/connect', { return: ORIGIN + '/trainer/' })
  const { url } = (await r.json()) as { url: string }
  const state = new URL(url).searchParams.get('state')!
  return { url, state, res: await callback(env, state) }
}

describe('Strava', () => {
  it('senza configurazione: 503; /health lo segnala', async () => {
    const env = mkEnv({ STRAVA_CLIENT_ID: '' })
    expect((await post(env, '/strava/status')).status).toBe(503)
    const h = await worker.fetch(new Request('https://w.dev/health'), env)
    expect(await h.json()).toMatchObject({ strava: false, stravaMissing: ['STRAVA_CLIENT_ID'] })
    const ok = await worker.fetch(new Request('https://w.dev/health'), mkEnv())
    expect(await ok.json()).toMatchObject({ strava: true })
    expect(JSON.stringify(await (await worker.fetch(new Request('https://w.dev/health'), mkEnv())).json())).not.toContain('stravaMissing')
  })
  it('collegamento: indirizzo di autorizzazione, scambio del codice e ritorno nell’app', async () => {
    const env = mkEnv()
    const { url, res } = await connect(env)
    const u = new URL(url)
    expect(u.origin + u.pathname).toBe('https://www.strava.com/oauth/authorize')
    expect(u.searchParams.get('scope')).toBe('activity:read_all')
    expect(u.searchParams.get('redirect_uri')).toBe('https://w.dev/strava/callback')
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(ORIGIN + '/trainer/#strava=ok')
    const st = await (await post(env, '/strava/status')).json()
    expect(st).toEqual({ connected: true, name: 'Anna Rossi' })
    // un altro account non risulta collegato; i token non sono in chiaro nel KV
    expect(await (await post(env, '/strava/status', {}, 'tok-altro')).json()).toMatchObject({ connected: false })
    expect([...env.KV.m.values()].some((v) => v.includes('acc-1') || v.includes('ref-1'))).toBe(false)
  })
  it('ritorno non valido: stato sconosciuto 400, permesso negato o scope mancante tornano nell’app con l’errore', async () => {
    const env = mkEnv()
    expect((await callback(env, 'inventato')).status).toBe(400)
    const a = await post(env, '/strava/connect', { return: ORIGIN + '/' })
    const s1 = new URL(((await a.json()) as { url: string }).url).searchParams.get('state')!
    expect((await callback(env, s1, 'error=access_denied')).headers.get('location')).toContain('#strava_error=denied')
    const b = await post(env, '/strava/connect', { return: ORIGIN + '/' })
    const s2 = new URL(((await b.json()) as { url: string }).url).searchParams.get('state')!
    expect((await callback(env, s2, 'scope=read&code=x')).headers.get('location')).toContain('#strava_error=scope')
    expect((await post(env, '/strava/connect', { return: 'https://evil.example/' })).status).toBe(400)
  })
  it('attività: prima quelle del giorno, dati minimi; senza collegamento 404; data non valida 400', async () => {
    const env = mkEnv()
    expect((await post(env, '/strava/activities', { date: '2026-03-02' })).status).toBe(404)
    await connect(env)
    expect((await post(env, '/strava/activities', { date: 'ieri' })).status).toBe(400)
    const r = (await (await post(env, '/strava/activities', { date: '2026-03-02' })).json()) as { activities: { id: number; distanceM: number }[] }
    expect(r.activities.map((a) => a.id)).toEqual([2, 1])
    expect(r.activities[1]).toMatchObject({ id: 1, distanceM: 8000, movingS: 2400, sport: 'Run' })
    expect(calls.some((c) => c.url.includes('/athlete/activities') && c.auth === 'acc-1')).toBe(true)
  })
  it('giri di un’attività; id non valido 400', async () => {
    const env = mkEnv()
    await connect(env)
    const r = (await (await post(env, '/strava/laps', { id: 2 })).json()) as { laps: unknown[] }
    expect(r.laps).toEqual([{ i: 1, name: 'Lap 1', distanceM: 2000, movingS: 700 }, { i: 2, name: '', distanceM: 800, movingS: 190 }])
    expect((await post(env, '/strava/laps', { id: '../x' })).status).toBe(400)
  })
  it('token scaduto: si rinnova da solo; Strava risponde 401: il collegamento viene tolto', async () => {
    const env = mkEnv()
    tokenExp = Math.floor(Date.now() / 1000) - 10 // già scaduto al primo uso
    await connect(env)
    await post(env, '/strava/activities', { date: '2026-03-02' })
    expect(calls.some((c) => c.url.includes('/athlete/activities') && c.auth === 'acc-new')).toBe(true)
    activitiesStatus = 401
    expect((await post(env, '/strava/activities', { date: '2026-03-02' })).status).toBe(401)
    expect(await (await post(env, '/strava/status')).json()).toMatchObject({ connected: false })
  })
  it('limite di richieste di Strava: 429; scollegamento: revoca e cancella', async () => {
    const env = mkEnv()
    await connect(env)
    activitiesStatus = 429
    expect((await post(env, '/strava/activities', { date: '2026-03-02' })).status).toBe(429)
    activitiesStatus = 200
    expect((await post(env, '/strava/disconnect')).status).toBe(200)
    expect(calls.some((c) => c.url === 'https://www.strava.com/oauth/deauthorize')).toBe(true)
    expect(await (await post(env, '/strava/status')).json()).toMatchObject({ connected: false })
  })
})
