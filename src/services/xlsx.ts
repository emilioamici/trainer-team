/** Excel (.xlsx) → testo CSV leggibile dall'AI: la conversione avviene sul dispositivo, a Gemini arriva solo il testo. */

export const isXlsx = (f: { name: string; type: string }): boolean =>
  /\.xlsx$/i.test(f.name) || f.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export const isOldExcel = (f: { name: string; type: string }): boolean => /\.xls$/i.test(f.name) || f.type === 'application/vnd.ms-excel'

type Cell = string | number | boolean | Date | null | undefined
/** `merges`: celle unite (righe e colonne da 0, estremi inclusi), quando il lettore le conosce. */
export interface Merge { r0: number; c0: number; r1: number; c1: number }
export interface SheetLike { sheet: string; data: Cell[][]; merges?: Merge[] }

const p2 = (n: number) => String(n).padStart(2, '0')
const cell = (v: Cell): string => {
  if (v === null || v === undefined) return ''
  const s = v instanceof Date ? `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}` : String(v)
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Una sezione CSV per foglio (righe e colonne vuote in fondo tolte), con il nome del foglio come titolo. */
export const sheetsToText = (sheets: SheetLike[]): string => {
  const out: string[] = []
  for (const s of sheets) {
    const rows = s.data.map((r) => r.map(cell))
    while (rows.length && rows[rows.length - 1].every((c) => c === '')) rows.pop()
    if (!rows.length) continue
    const width = Math.max(...rows.map((r) => { let n = r.length; while (n > 0 && r[n - 1] === '') n--; return n }))
    out.push(`### ${s.sheet}`, ...rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? '').join(',')), '')
  }
  return out.join('\n').trim()
}

const hasData = (s: SheetLike) => s.data.some((r) => r.some((c) => c !== null && c !== ''))

/** Tutti i fogli del file, come li mostra Excel. */
export const readSheets = async (file: File): Promise<SheetLike[]> => {
  const { readXlsxDisplayed } = await import('./xlsxRaw')
  const { default: readXlsxFile } = await import('read-excel-file/browser')
  let sheets: SheetLike[]
  try { sheets = readXlsxDisplayed(new Uint8Array(await file.arrayBuffer())) } catch { sheets = [] }
  if (!sheets.some(hasData)) {
    // lettore minimo non riuscito: libreria completa (le celle con formato data diventano date)
    try { sheets = (await readXlsxFile(file)) as SheetLike[] } catch { throw new Error('Non riesco a leggere il file Excel: salvalo di nuovo come .xlsx oppure esportalo in CSV o PDF') }
  }
  return sheets
}

export interface SheetInfo { name: string; rows: number }
/** Fogli con contenuto (nome e righe), per far scegliere da quale importare. */
export const listXlsxSheets = async (file: File): Promise<SheetInfo[]> =>
  (await readSheets(file)).filter(hasData).map((s) => ({ name: s.sheet, rows: s.data.filter((r) => r.some((c) => c !== null && c !== '')).length }))

/** `only`: nomi dei fogli da leggere (tutti se omesso). */
export const xlsxToText = async (file: File, only?: string[]): Promise<string> => {
  let sheets = await readSheets(file)
  if (only) sheets = sheets.filter((s) => only.includes(s.sheet))
  const text = sheetsToText(sheets)
  if (!text) throw new Error(only ? 'I fogli scelti sono vuoti' : 'Il file Excel è vuoto')
  return text
}
