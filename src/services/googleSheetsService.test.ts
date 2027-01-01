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
    const fmt = calls.filter((c) => c.url.endsWith(':batchUpdate')).map((c) => JSON.parse(c.body!).requests[0].repeatCell)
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
})
