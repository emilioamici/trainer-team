import { mergeAiJson, splitRows } from './chunks'
import { health, WorkerError, workerPost } from './workerService'
import { isOldExcel, isXlsx, xlsxToText } from './xlsx'

/** Importazione con AI (Gemini) tramite il Worker: la chiave API non è mai nell'app. */
export const aiAvailable = async (): Promise<boolean> => !!(await health())?.ai

export const AI_MAX_BYTES = 5 * 1024 * 1024

const BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
  txt: 'text/plain', csv: 'text/csv', md: 'text/markdown', html: 'text/html', htm: 'text/html', json: 'application/json',
}
/** Tipo MIME accettato da Gemini, oppure null (Word/Excel non sono leggibili direttamente). */
export const aiMime = (f: { name: string; type: string }): string | null => {
  const ext = f.name.toLowerCase().split('.').pop() ?? ''
  const t = f.type || BY_EXT[ext] || ''
  return Object.values(BY_EXT).includes(t) ? t : BY_EXT[ext] ?? null
}

const toBase64 = (f: File): Promise<string> =>
  new Promise((ok, ko) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1] ?? '')
    r.onerror = () => ko(new Error('Lettura del file non riuscita'))
    r.readAsDataURL(f)
  })

/** Toglie eventuali ``` attorno al JSON e lo rende leggibile. */
export const cleanAiJson = (raw: string): string => {
  const s = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return JSON.stringify(JSON.parse(s), null, 2) } catch { return s }
}

export interface AiResult { text: string; remaining: number; limit: number; truncated: boolean }
interface AiReply { text: string; remaining: number; limit: number; truncated?: boolean }
export interface AiOptions {
  /** Tabelle lunghe (Excel/CSV): una chiamata ogni blocco di righe, risultati uniti. Solo per elenchi in cui ogni riga è indipendente. */
  chunk?: boolean
  onProgress?: (part: number, parts: number) => void
  /** Excel: nomi dei fogli da importare (tutti se omesso). */
  sheets?: string[]
}

export const convertWithAi = async (input: File, prompt: string, token: string, opts: AiOptions = {}): Promise<AiResult> => {
  if (isOldExcel(input)) throw new Error('Il vecchio formato Excel (.xls) non è leggibile: salvalo come .xlsx oppure esportalo in CSV o PDF')
  const tabular = isXlsx(input) || /\.csv$/i.test(input.name) || input.type === 'text/csv'
  // Excel: si converte in testo sul dispositivo e a Gemini arriva quel testo
  const file = isXlsx(input) ? new File([await xlsxToText(input, opts.sheets)], input.name.replace(/\.xlsx$/i, '') + '.txt', { type: 'text/plain' }) : input
  const mimeType = aiMime(file)
  if (!mimeType) throw new Error('Formato non supportato: usa PDF, immagine, testo o CSV (Word: esporta in PDF)')
  if (input.size > AI_MAX_BYTES || file.size > AI_MAX_BYTES) throw new Error('File troppo grande (massimo 5 MB)')
  const parts = opts.chunk && tabular ? splitRows(await file.text()) : null
  if (!parts || parts.length === 1) {
    const r = await workerPost<AiReply>('/ai/import', token, { mimeType, data: await toBase64(file), prompt })
    return { text: cleanAiJson(r.text), remaining: r.remaining, limit: r.limit, truncated: !!r.truncated }
  }
  const texts: string[] = []
  let last: AiReply | undefined, truncated = false
  for (const [i, body] of parts.entries()) {
    opts.onProgress?.(i + 1, parts.length)
    const note = `\n\nNOTA: questo è il blocco ${i + 1} di ${parts.length} dello stesso file (la prima riga è l'intestazione). Converti SOLO le righe di questo blocco e tutte, senza riassumere. / This is part ${i + 1} of ${parts.length} of the same file: convert ONLY the rows of this part, all of them.`
    const data = await toBase64(new File([body], 'parte.txt', { type: 'text/plain' }))
    // se Gemini è sovraccarico (il Worker ha già riprovato) si riprova ancora qualche volta con una pausa
    for (let attempt = 1; ; attempt++) {
      try { last = await workerPost<AiReply>('/ai/import', token, { mimeType: 'text/plain', data, prompt: prompt + note, part: i + 1 }); break }
      catch (e) { if (attempt >= 3 || !(e instanceof WorkerError) || e.status !== 502) throw e; await new Promise((r) => setTimeout(r, 4000 * attempt)) }
    }
    truncated ||= !!last!.truncated
    texts.push(cleanAiJson(last!.text))
  }
  return { text: mergeAiJson(texts), remaining: last!.remaining, limit: last!.limit, truncated }
}
