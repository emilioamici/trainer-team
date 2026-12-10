/**
 * Lettore minimo di .xlsx che restituisce le celle come le mostra Excel.
 * Serve perché le librerie trasformano in data ogni cella con formato data: se nel foglio c'è «6-8» (ripetizioni da 6 a 8),
 * Excel lo salva come 6 agosto e l'AI leggerebbe «2026-08-06». Qui una data senza anno torna «giorno-mese» (6-8),
 * una data con l'anno resta AAAA-MM-GG.
 */
import { unzipSync, strFromU8 } from 'fflate'
import type { Merge, SheetLike } from './xlsx'

const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()] ?? ''
})
const attr = (tag: string, name: string) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag); return m ? decode(m[1]!) : undefined }
const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1]!)).join('')

type Kind = 'none' | 'date' | 'time'
interface Fmt { kind: Kind; year: boolean; day: boolean; month: boolean; hour: boolean }
const NO_FMT: Fmt = { kind: 'none', year: false, day: false, month: false, hour: false }

/** Formati incorporati di Excel che sono date/ore (id → codice). */
const BUILTIN: Record<number, string> = {
  14: 'm/d/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'm/d/yy h:mm',
  45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0',
}
for (const id of [27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]) BUILTIN[id] = 'yyyy/m/d' // date con l'anno (asiatiche)

const analyse = (code: string): Fmt => {
  const c = code.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[(?!h|m|s)[^\]]*\]/gi, '').replace(/_./g, '').replace(/\*./g, '')
  const hour = /h/i.test(c), sec = /s/i.test(c), year = /y/i.test(c), day = /d/i.test(c)
  const month = /m/i.test(c) && !(hour || sec) || /m{3,}/i.test(c) || (/m/i.test(c) && (day || year))
  if (!(hour || sec || year || day || month)) return NO_FMT
  return { kind: (hour || sec) && !(year || day) ? 'time' : 'date', year, day, month, hour }
}

const p2 = (n: number) => String(n).padStart(2, '0')
const serialToText = (n: number, f: Fmt): string => {
  const ms = Math.round((n - 25569) * 86400000) // 1970-01-01 = 25569
  const d = new Date(ms)
  const time = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
  if (f.kind === 'time') return time
  const day = d.getUTCDate(), month = d.getUTCMonth() + 1, year = d.getUTCFullYear()
  const hasTime = f.hour && (d.getUTCHours() || d.getUTCMinutes())
  if (f.year) {
    if (!f.day && !f.month) return String(year)
    if (!f.day) return `${year}-${p2(month)}`
    return `${year}-${p2(month)}-${p2(day)}${hasTime ? ' ' + time : ''}`
  }
  if (f.day && f.month) return `${day}-${month}` // come l'aveva scritta l'utente (es. «6-8»)
  if (f.month) return String(month)
  return String(day)
}

const colIndex = (ref: string) => { let n = 0; for (const ch of /^[A-Z]+/i.exec(ref)?.[0] ?? '') n = n * 26 + ch.toUpperCase().charCodeAt(0) - 64; return n - 1 }
const rowIndex = (ref: string) => parseInt(/\d+/.exec(ref)?.[0] ?? '0', 10) - 1

/** Fogli dell'xlsx con i valori «come si vedono». Lancia se il file non è un xlsx leggibile. */
export const readXlsxDisplayed = (bytes: Uint8Array): SheetLike[] => {
  const files = unzipSync(bytes, { filter: (f) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(f.name) })
  const read = (name: string) => (files[name] ? strFromU8(files[name]!) : '')
  const workbook = read('xl/workbook.xml')
  if (!workbook) throw new Error('xlsx non valido')

  const shared = [...read('xl/sharedStrings.xml').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]!))

  const custom = new Map<number, string>()
  const styles = read('xl/styles.xml')
  for (const m of styles.matchAll(/<numFmt\b([^>]*?)\/?>/g)) { const id = attr(m[1]!, 'numFmtId'); const code = attr(m[1]!, 'formatCode'); if (id && code !== undefined) custom.set(+id, code) }
  const cellXfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? ''
  const xfFmt: Fmt[] = [...cellXfs.matchAll(/<xf\b([^>]*?)\/?>/g)].map((m) => {
    const id = +(attr(m[1]!, 'numFmtId') ?? 0)
    const code = custom.get(id) ?? BUILTIN[id]
    return code ? analyse(code) : NO_FMT
  })

  const rels = new Map<string, string>()
  for (const m of read('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\b([^>]*?)\/?>/g)) { const id = attr(m[1]!, 'Id'), target = attr(m[1]!, 'Target'); if (id && target) rels.set(id, target) }

  const out: SheetLike[] = []
  for (const m of workbook.matchAll(/<sheet\b([^>]*?)\/?>/g)) {
    const name = attr(m[1]!, 'name') ?? 'Foglio'
    const rid = attr(m[1]!, 'r:id') ?? /r:id="([^"]*)"/.exec(m[1]!)?.[1]
    const target = rid ? rels.get(rid) : undefined
    if (!target) continue
    const xml = read(target.startsWith('/') ? target.slice(1) : 'xl/' + target)
    const data: (string | number | boolean | null)[][] = []
    for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = c[1]!, inner = c[2] ?? ''
      const ref = attr(a, 'r'); if (!ref) continue
      const t = attr(a, 't') ?? 'n', s = +(attr(a, 's') ?? 0)
      const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner)?.[1]
      let val: string | number | boolean | null = null
      if (t === 's') val = v !== undefined ? shared[+v] ?? '' : null
      else if (t === 'inlineStr') val = texts(inner)
      else if (t === 'str') val = v !== undefined ? decode(v) : null
      else if (t === 'b') val = v === '1'
      else if (t === 'e') val = null
      else if (v !== undefined && v !== '') {
        const n = Number(v), f = xfFmt[s] ?? NO_FMT
        val = Number.isFinite(n) ? (f.kind !== 'none' ? serialToText(n, f) : parseFloat(n.toPrecision(12))) : decode(v)
      }
      if (val === null || val === '') continue
      const r = rowIndex(ref), col = colIndex(ref)
      if (r < 0 || col < 0) continue
      ;(data[r] ??= [])[col] = val
    }
    const merges: Merge[] = []
    for (const mc of xml.matchAll(/<mergeCell\b([^>]*?)\/?>/g)) {
      const [a0, a1] = (attr(mc[1]!, 'ref') ?? '').split(':')
      if (a0 && a1) merges.push({ r0: rowIndex(a0), c0: colIndex(a0), r1: rowIndex(a1), c1: colIndex(a1) })
    }
    out.push({ sheet: name, data: Array.from(data, (row) => (row ? Array.from(row, (x) => x ?? null) : [])), ...(merges.length ? { merges } : {}) })
  }
  return out
}
