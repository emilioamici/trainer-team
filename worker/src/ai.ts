import { verifyBearer } from './google'
import { HttpError, json, type Env } from './util'

/**
 * Importazione di un piano con Gemini: il file arriva dall'app, la chiave API resta qui (segreto del Worker).
 * Tetti: AI_MONTHLY_LIMIT richieste per account al mese e AI_GLOBAL_LIMIT in totale (protezione dagli abusi).
 */
const MAX_FILE_BYTES = 5 * 1024 * 1024
const MAX_PROMPT = 12_000
const DEFAULT_USER_LIMIT = 10
const DEFAULT_GLOBAL_LIMIT = 60
/** Un anno di allenamenti è un JSON lungo: si chiede un'uscita ampia (il predefinito del modello è più corto). */
const MAX_OUTPUT_TOKENS = 32_768
const MAX_PARTS = 30
const MAX_TRIES = 3
const MODEL = 'gemini-3.5-flash-lite'

export const aiReady = (env: Env) => !!env.GEMINI_API_KEY

/** Tipi che Gemini legge direttamente (Word/Excel no: vanno esportati in PDF o CSV). */
const okMime = (m: string) => m === 'application/pdf' || /^image\/(png|jpe?g|webp|heic|heif)$/.test(m) || /^text\/(plain|csv|html|markdown)$/.test(m) || m === 'application/json'

const limitOf = (v: string | undefined, d: number) => { const n = parseInt(v ?? '', 10); return Number.isFinite(n) && n >= 0 ? n : d }
const month = () => new Date().toISOString().slice(0, 7)
const getN = async (env: Env, k: string) => parseInt((await env.KV.get(k)) ?? '0', 10) || 0
const putN = (env: Env, k: string, n: number) => env.KV.put(k, String(Math.max(0, n)), { expirationTtl: 45 * 86_400 })

const allowed = (env: Env, email: string) => {
  const list = (env.AI_ALLOWED_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  return list.length === 0 || list.includes(email)
}

const readBody = async (req: Request) => {
  const text = await req.text()
  if (text.length > Math.ceil(MAX_FILE_BYTES * 1.4) + MAX_PROMPT + 2000) throw new HttpError(413, 'File troppo grande (massimo 5 MB)')
  try { return JSON.parse(text) as { mimeType?: unknown; data?: unknown; prompt?: unknown; part?: unknown } } catch { throw new HttpError(400, 'JSON non valido') }
}

export async function aiStatus(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!aiReady(env)) throw new HttpError(503, 'Importazione con AI non configurata')
  const me = await verifyBearer(env, req)
  const limit = limitOf(env.AI_MONTHLY_LIMIT, DEFAULT_USER_LIMIT)
  const used = await getN(env, `ai:${month()}:${me.email}`)
  return json({ allowed: allowed(env, me.email), used, limit, remaining: Math.max(0, limit - used) }, 200, cors)
}

export async function aiImport(env: Env, req: Request, cors: Record<string, string>): Promise<Response> {
  if (!aiReady(env)) throw new HttpError(503, 'Importazione con AI non configurata')
  const me = await verifyBearer(env, req)
  if (!allowed(env, me.email)) throw new HttpError(403, 'Funzione riservata al coach')
  const b = await readBody(req)
  const mime = typeof b.mimeType === 'string' ? b.mimeType.toLowerCase() : ''
  const data = typeof b.data === 'string' ? b.data : ''
  const prompt = typeof b.prompt === 'string' ? b.prompt.slice(0, MAX_PROMPT) : ''
  if (!okMime(mime)) throw new HttpError(415, 'Formato non supportato: usa PDF, immagine, testo o CSV (Word/Excel: esporta in PDF)')
  if (!data || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length * 0.75 > MAX_FILE_BYTES) throw new HttpError(413, 'File vuoto o troppo grande (massimo 5 MB)')
  if (prompt.length < 20) throw new HttpError(400, 'Prompt mancante')

  // blocchi di un file lungo: il primo conta come importazione dell'utente, i successivi no (contano solo nel tetto globale)
  const part = typeof b.part === 'number' && Number.isInteger(b.part) ? Math.min(Math.max(b.part, 1), MAX_PARTS) : 1
  const m = month()
  const userKey = `ai:${m}:${me.email}`
  const globalKey = `ai:${m}:*`
  const userLimit = limitOf(env.AI_MONTHLY_LIMIT, DEFAULT_USER_LIMIT)
  const globalLimit = limitOf(env.AI_GLOBAL_LIMIT, DEFAULT_GLOBAL_LIMIT)
  const [u, g] = await Promise.all([getN(env, userKey), getN(env, globalKey)])
  if (part === 1 && u >= userLimit) throw new HttpError(429, `Hai usato tutte le ${userLimit} importazioni AI di questo mese`)
  if (g >= globalLimit) throw new HttpError(429, 'Limite mensile del servizio raggiunto: riprova il mese prossimo o usa il prompt manuale')
  // si conta prima della chiamata; se Gemini fallisce si restituisce
  const uNew = part === 1 ? u + 1 : u
  await Promise.all([part === 1 ? putN(env, userKey, uNew) : undefined, putN(env, globalKey, g + 1)])
  const refund = () => Promise.all([part === 1 ? putN(env, userKey, u) : undefined, putN(env, globalKey, g)])

  const call = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL || MODEL)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data } }, { text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: MAX_OUTPUT_TOKENS },
    }),
  })
  // Gemini a volte risponde 500/503 («alta richiesta»): sono picchi temporanei, si riprova con una pausa crescente
  const pause = limitOf(env.AI_RETRY_MS, 1500)
  let res: Response
  try {
    res = await call()
    for (let i = 1; i < MAX_TRIES && [500, 502, 503, 504].includes(res.status); i++) {
      await new Promise((r) => setTimeout(r, pause * i))
      res = await call()
    }
  } catch {
    await refund()
    throw new HttpError(502, 'Gemini non raggiungibile')
  }
  if (!res.ok) {
    await refund()
    if (res.status === 429) throw new HttpError(429, 'Gemini ha raggiunto il limite gratuito: riprova tra poco')
    // il motivo di Gemini (chiave non valida, modello ritirato, file non leggibile…) aiuta a capire: non contiene dati dell'utente né la chiave
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: unknown } }
    const why = typeof err.error?.message === 'string' ? err.error.message.replace(/AIza[\w-]+/g, '***').replace(/\s+/g, ' ').slice(0, 160) : ''
    console.warn('gemini', res.status, why)
    throw new HttpError(502, `Gemini ha rifiutato la richiesta (${res.status}${why ? ': ' + why : ''})`)
  }
  const j = (await res.json().catch(() => ({}))) as { candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[] }
  const out = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim()
  if (!out) {
    await refund()
    throw new HttpError(502, 'Gemini non ha prodotto risultati: riprova con un file più chiaro')
  }
  // MAX_TOKENS: la risposta si è interrotta a metà, l'app avvisa di importare un periodo più breve
  const truncated = j.candidates?.[0]?.finishReason === 'MAX_TOKENS'
  return json({ text: out, ...(truncated ? { truncated: true } : {}), used: uNew, limit: userLimit, remaining: Math.max(0, userLimit - uNew) }, 200, cors)
}
