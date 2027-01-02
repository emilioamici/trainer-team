import { describe, expect, it, vi } from 'vitest'

vi.mock('./googleDriveService', () => ({
  config: { apiKey: () => '', appId: () => '' },
  DriveError: class DriveError extends Error { constructor(public status: number, m: string) { super(m) } },
  getToken: () => 'tok',
  hasSheetsScope: async () => true,
}))

describe('colore di «Allenamento svolto»', () => {
  it('scrive i valori e poi colora solo il testo della cella C (verde svolto, arancione in parte, nessun colore altrimenti)', async () => {
    const calls: { url: string; body?: string }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined })
      if (url.includes('fields=sheets.properties')) return Response.json({ sheets: [{ properties: { sheetId: 123, title: 'Programma 2027' } }] })
      return Response.json({})
    }))
    const { writeSheetFeedback } = await import('./googleSheetsService')
    await writeSheetFeedback('ID', 'Programma 2027', 4, ['Svolto', '', 'Buone', ''], 'green')
    await writeSheetFeedback('ID', 'Programma 2027', 5, ['Altro', '', '', ''], 'orange')
    await writeSheetFeedback('ID', 'Programma 2027', 6, ['Non svolto', '', '', ''], null)
    const fmt = calls.filter((c) => c.url.endsWith(':batchUpdate')).map((c) => JSON.parse(c.body!).requests[0].repeatCell).filter((r) => r.range.startColumnIndex === 2)
    expect(fmt).toHaveLength(3)
    expect(fmt[0].range).toEqual({ sheetId: 123, startRowIndex: 3, endRowIndex: 4, startColumnIndex: 2, endColumnIndex: 3 })
    expect(fmt[0].fields).toBe('userEnteredFormat.textFormat.foregroundColorStyle')
    expect(fmt[0].cell.userEnteredFormat.textFormat.foregroundColorStyle.rgbColor).toEqual({ red: 0.2, green: 0.66, blue: 0.33 })
    expect(fmt[1].cell.userEnteredFormat.textFormat.foregroundColorStyle.rgbColor).toEqual({ red: 0.98, green: 0.55, blue: 0 })
    expect(fmt[2].cell.userEnteredFormat.textFormat).toEqual({})
    // l'elenco dei fogli si chiede una volta sola
    expect(calls.filter((c) => c.url.includes('fields=sheets.properties')).length).toBe(1)
    vi.unstubAllGlobals()
  })

  it('«Allenamento previsto»: rosso saltato, verde svolto, arancione in parte; senza esito torna il colore di prima (es. arancione del coach)', async () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
    const orange = { rgbColor: { red: 1, green: 0.6, blue: 0 } }
    let cellB: unknown = orange
    const sent: unknown[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('fields=sheets.properties')) return Response.json({ sheets: [{ properties: { sheetId: 7, title: 'Programma 2027' } }] })
      if (url.includes('ranges=')) return Response.json({ sheets: [{ data: [{ rowData: [{ values: [{ userEnteredFormat: { textFormat: { foregroundColorStyle: cellB } } }] }] }] }] })
      if (url.endsWith(':batchUpdate')) {
        const rc = JSON.parse(init!.body as string).requests[0].repeatCell
        if (rc.range.startColumnIndex === 1) { sent.push(rc.cell.userEnteredFormat.textFormat); cellB = rc.cell.userEnteredFormat.textFormat.foregroundColorStyle }
      }
      return Response.json({})
    }))
    const { colorPlannedCell } = await import('./googleSheetsService')
    await colorPlannedCell('ID2', 'Programma 2027', 12, 'red')
    expect(sent[0]).toEqual({ foregroundColorStyle: { rgbColor: { red: 0.85, green: 0.19, blue: 0.15 } } })
    await colorPlannedCell('ID2', 'Programma 2027', 12, 'red') // già rosso: niente
    expect(sent).toHaveLength(1)
    await colorPlannedCell('ID2', 'Programma 2027', 12, 'green') // da saltato a svolto: verde, senza perdere l'arancione del coach
    expect(sent[1]).toEqual({ foregroundColorStyle: { rgbColor: { red: 0.2, green: 0.66, blue: 0.33 } } })
    await colorPlannedCell('ID2', 'Programma 2027', 12, 'orange')
    expect(sent[2]).toEqual({ foregroundColorStyle: { rgbColor: { red: 0.98, green: 0.55, blue: 0 } } })
    await colorPlannedCell('ID2', 'Programma 2027', 12, null)
    expect(sent[3]).toEqual({ foregroundColorStyle: orange })
    await colorPlannedCell('ID2', 'Programma 2027', 12, null) // colore del coach: non si tocca
    expect(sent).toHaveLength(4)
    vi.unstubAllGlobals()
  })
})
