/**
 * Lettura e scrittura sul foglio Google Sheets scelto dall'utente dal proprio Google Drive.
 * Usa il token OAuth di Google Drive (`drive.file`): il file viene aperto tramite Google Picker
 * (oppure tramite URL/ID se accessibile). Il foglio RIEPILOGO non viene mai letto né modificato.
 */
import { t } from '../i18n'
import { colLetter, type LoadCell } from '../lib/gymLoads'
import { parseGymSheet, parseProgramSheet, type DoneColor, type SheetStyle } from '../lib/sheetDb'
import type { StrengthSheet, WorkoutSession } from '../types'
import { config, DriveError, getToken, hasSheetsScope } from './googleDriveService'

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets'

export function extractSpreadsheetId(input: string): string | null {
  const s = input.trim()
  if (!s) return null
  const m = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(s)
  if (m) return m[1]
  return /^[a-zA-Z0-9-_]{20,}$/.test(s) ? s : null
}

const sheetsCall = async (url: string, init: RequestInit = {}): Promise<Response> => {
  const tok = getToken()
  if (!tok) throw new DriveError(401, t('Non sei collegato a Google.'))
  let res: Response
  try {
    res = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${tok}`, ...(init.headers as Record<string, string> | undefined) },
    })
  } catch {
    throw new DriveError(0, t('Rete non raggiungibile'))
  }
  if (!res.ok) {
    const msg = (await res.json().catch(() => null))?.error?.message || res.statusText
    throw new DriveError(res.status, msg)
  }
  return res
}

/** Errore di accesso al foglio: con `drive.file` Google fa leggere all'app solo i file aperti con il Picker, non quelli incollati come link. */
export const isSheetAccessError = (e: unknown): boolean => e instanceof DriveError && (e.status === 403 || e.status === 404)
export const sheetAccessMessage = () => t('Non riesco ad aprire il foglio collegato: in Impostazioni → Database Google Sheet incolla di nuovo il link e tocca «Collega».')
/** L'accesso a Google è di prima della 2.0.103: manca il permesso sui Fogli, serve ricollegare l'account una volta. */
export class SheetsScopeError extends DriveError {
  constructor() { super(403, t('Per leggere e scrivere il foglio dal link serve un nuovo permesso di Google: tocca «Ricollega Google» e accetta l’accesso ai Fogli.')) }
}

/** Controlla che l'app possa leggere il foglio prima di collegarlo. Se no lancia un DriveError 403/404 con un messaggio chiaro. */
export async function checkSpreadsheetAccess(spreadsheetId: string): Promise<string> {
  try {
    const res = await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=properties.title`)
    return ((await res.json()) as { properties?: { title?: string } }).properties?.title || 'Google Sheet'
  } catch (e) {
    if (!isSheetAccessError(e)) throw e
    if (!(await hasSheetsScope())) throw new SheetsScopeError()
    throw new DriveError((e as DriveError).status, t('Non riesco ad aprire questo foglio con il tuo account Google: controlla il link e che il foglio sia condiviso con te.'))
  }
}

export interface SheetDatabasePayload {
  spreadsheetId: string
  title: string
  programSheet: string
  gymSheet: string | null
  athleteName: string
  style: SheetStyle
  /** righe da riscrivere nel formato del coach (vedi parseProgramSheet) */
  fixRows: number[]
  sessions: WorkoutSession[]
  strengthSheets: StrengthSheet[]
}

const isSummarySheet = (title: string) => /riepilogo/i.test(title)
const isProgramSheet = (title: string) => /programma/i.test(title)
const isGymSheet = (title: string) => /palestra|scheda|gym/i.test(title)

export async function readSpreadsheetDb(spreadsheetId: string): Promise<SheetDatabasePayload> {
  const metaRes = await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`)
  const meta = (await metaRes.json()) as { properties?: { title?: string }; sheets?: { properties?: { title?: string } }[] }
  const title = meta.properties?.title || 'Google Sheet'
  const sheetTitles = (meta.sheets ?? [])
    .map((s) => s.properties?.title ?? '')
    .filter((name) => name && !isSummarySheet(name))

  const programSheet = sheetTitles.find(isProgramSheet) ?? sheetTitles.find((n) => !isGymSheet(n))
  if (!programSheet) throw new DriveError(404, t('Foglio del programma non trovato nel file selezionato.'))
  const gymSheet = sheetTitles.find(isGymSheet) ?? null

  const ranges = [`'${programSheet}'!A1:S1000`, ...(gymSheet ? [`'${gymSheet}'!A1:AF200`] : [])]
  const qs = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&')
  const valRes = await sheetsCall(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${qs}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`,
  )
  const valJson = (await valRes.json()) as { valueRanges?: { values?: unknown[][] }[] }
  const progRows = valJson.valueRanges?.[0]?.values ?? []
  const gymRows = gymSheet ? (valJson.valueRanges?.[1]?.values ?? []) : []

  const { athleteName, sessions, style, fixRows } = parseProgramSheet(programSheet, progRows)
  const strengthSheets = gymRows.length ? parseGymSheet(gymRows) : []

  return { spreadsheetId, title, programSheet, gymSheet, athleteName, style, fixRows, sessions, strengthSheets }
}

/** Scrive solo le colonne C, D, E, F della riga corrispondente all'allenamento (non tocca il resto del foglio). */
export async function writeSheetFeedback(
  spreadsheetId: string,
  sheetName: string,
  row: number,
  values: [string, string, string, string],
  color: DoneColor = null,
  skipped = false,
): Promise<void> {
  const range = `'${sheetName}'!C${row}:F${row}`
  await sheetsCall(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ range, majorDimension: 'ROWS', values: [values] }),
    },
  )
  await colorDoneCell(spreadsheetId, sheetName, row, color)
  await colorPlannedCell(spreadsheetId, sheetName, row, skipped ? 'red' : color)
}

/** Pesi della palestra nelle colonne «CARICHI UTILIZZATI DAL CLIENTE» (RAW: «10/12» resta testo e non diventa una data). */
export async function writeLoadCells(spreadsheetId: string, cells: LoadCell[]): Promise<void> {
  if (!cells.length) return
  const data = cells.map((c) => { const range = `'${c.sheet}'!${colLetter(c.col)}${c.row}`; return { range, majorDimension: 'ROWS', values: [[c.value]] } })
  await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ valueInputOption: 'RAW', data }),
  })
}

/** Verde e arancione ben leggibili sia sullo sfondo chiaro sia su quello scuro del foglio. */
const RGB: Record<'green' | 'orange', { red: number; green: number; blue: number }> = {
  green: { red: 0.2, green: 0.66, blue: 0.33 }, // #34A853
  orange: { red: 0.98, green: 0.55, blue: 0.0 }, // #FA8C00
}
const gids = new Map<string, number>()
const sheetGid = async (spreadsheetId: string, sheetName: string): Promise<number | null> => {
  const key = `${spreadsheetId}|${sheetName}`
  if (gids.has(key)) return gids.get(key)!
  const res = await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`)
  const j = (await res.json()) as { sheets?: { properties?: { sheetId?: number; title?: string } }[] }
  for (const sh of j.sheets ?? []) if (sh.properties?.title !== undefined && sh.properties.sheetId !== undefined) gids.set(`${spreadsheetId}|${sh.properties.title}`, sh.properties.sheetId)
  return gids.get(key) ?? null
}

/** Colora solo il testo della cella C della riga (senza toccare sfondo, bordi o altre formattazioni); `null` torna al colore del foglio. */
export async function colorDoneCell(spreadsheetId: string, sheetName: string, row: number, color: DoneColor): Promise<void> {
  const gid = await sheetGid(spreadsheetId, sheetName)
  if (gid === null) return
  await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({
      requests: [{
        repeatCell: {
          range: { sheetId: gid, startRowIndex: row - 1, endRowIndex: row, startColumnIndex: 2, endColumnIndex: 3 },
          cell: { userEnteredFormat: { textFormat: color ? { foregroundColorStyle: { rgbColor: RGB[color] } } : {} } },
          fields: 'userEnteredFormat.textFormat.foregroundColorStyle',
        },
      }],
    }),
  })
}

/** Rosso per «Allenamento previsto» quando l'allenamento è saltato (regola di Emilio). */
const RED = { red: 0.85, green: 0.19, blue: 0.15 } // #D93025
type PlannedColor = DoneColor | 'red'
const APP_RGB = { ...RGB, red: RED }
type ColorStyle = { rgbColor?: { red?: number; green?: number; blue?: number }; themeColor?: string }
const same = (c: ColorStyle | undefined, rgb: { red: number; green: number; blue: number }) => !!c?.rgbColor && (['red', 'green', 'blue'] as const).every((k) => Math.abs((c.rgbColor![k] ?? 0) - rgb[k]) < 0.02)
const appColorOf = (c?: ColorStyle): PlannedColor => ((Object.keys(APP_RGB) as (keyof typeof APP_RGB)[]).find((k) => same(c, APP_RGB[k])) ?? null)
const savedKey = (id: string, sheet: string, row: number) => `trainer:sheetB:${id}:${sheet}:${row}`

/**
 * Cella B (allenamento previsto), stessi colori dell'esito (regola di Emilio): verde svolto, arancione in parte, rosso saltato.
 * Il colore che aveva prima (es. l'arancione delle gare scelto dal coach) si ricorda sul dispositivo e torna quando l'allenamento
 * non ha più un esito. Un colore che non ha messo l'app non si perde mai.
 */
export async function colorPlannedCell(spreadsheetId: string, sheetName: string, row: number, color: PlannedColor): Promise<void> {
  const gid = await sheetGid(spreadsheetId, sheetName)
  if (gid === null) return
  const a1 = encodeURIComponent(`'${sheetName}'!B${row}`)
  const cur = await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?ranges=${a1}&fields=sheets.data.rowData.values.userEnteredFormat.textFormat.foregroundColorStyle`)
  const j = (await cur.json()) as { sheets?: { data?: { rowData?: { values?: { userEnteredFormat?: { textFormat?: { foregroundColorStyle?: ColorStyle } } }[] }[] }[] }[] }
  const now = j.sheets?.[0]?.data?.[0]?.rowData?.[0]?.values?.[0]?.userEnteredFormat?.textFormat?.foregroundColorStyle
  const key = savedKey(spreadsheetId, sheetName, row)
  const current = appColorOf(now)
  let next: ColorStyle | null | undefined
  if (color && current !== color) {
    // il colore del coach si salva solo la prima volta (quando non c'è ancora un colore dell'app)
    if (!current) try { localStorage.setItem(key, JSON.stringify(now ?? null)) } catch { /* ignora */ }
    next = { rgbColor: APP_RGB[color] }
  } else if (!color && current) {
    let saved: ColorStyle | null = null
    try { saved = JSON.parse(localStorage.getItem(key) ?? 'null') as ColorStyle | null; localStorage.removeItem(key) } catch { /* ignora */ }
    next = saved
  }
  if (next === undefined) return // niente da cambiare
  await sheetsCall(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({
      requests: [{
        repeatCell: {
          range: { sheetId: gid, startRowIndex: row - 1, endRowIndex: row, startColumnIndex: 1, endColumnIndex: 2 },
          cell: { userEnteredFormat: { textFormat: next ? { foregroundColorStyle: next } : {} } },
          fields: 'userEnteredFormat.textFormat.foregroundColorStyle',
        },
      }],
    }),
  })
}

/** Apre Google Picker filtrato sui fogli di calcolo Google Sheets dell'utente. `fileId`: mostra solo quel foglio (es. da un link incollato) per dargli il permesso con un tocco. */
export async function pickSpreadsheet(fileId?: string): Promise<{ id: string; name: string } | null> {
  if (!config.apiKey() || !config.appId()) {
    throw new DriveError(0, t('Per aprire il selettore di Drive servono API key e App ID (Impostazioni → Sincronizzazione).'))
  }
  const token = getToken()
  if (!token) throw new DriveError(401, t('Non sei collegato a Google.'))
  await new Promise<void>((resolve, reject) => {
    if (window.gapi) { resolve(); return }
    const el = document.createElement('script')
    el.src = 'https://apis.google.com/js/api.js'
    el.async = true
    el.onload = () => resolve()
    el.onerror = () => reject(new DriveError(0, t('Impossibile caricare Google Picker.')))
    document.head.appendChild(el)
  })
  await new Promise<void>((resolve) => window.gapi.load('picker', { callback: () => resolve() }))
  const g = window.google
  return new Promise<{ id: string; name: string } | null>((resolve) => {
    const view = new g.picker.DocsView(g.picker.ViewId.SPREADSHEETS)
    if (fileId) view.setFileIds(fileId)
    const picker = new g.picker.PickerBuilder()
      .addView(view)
      .setOrigin(window.location.origin)
      .setOAuthToken(token)
      .setDeveloperKey(config.apiKey())
      .setAppId(config.appId())
      .setCallback((d: { action: string; docs?: { id: string; name?: string }[] }) => {
        if (d.action === 'picked' && d.docs?.[0]) resolve({ id: d.docs[0].id, name: d.docs[0].name || 'Google Sheet' })
        else if (d.action === 'cancel') resolve(null)
      })
      .build()
    picker.setVisible(true)
  })
}
