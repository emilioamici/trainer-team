import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { listXlsxSheets, sheetsToText, xlsxToText } from './xlsx'
import { readXlsxDisplayed } from './xlsxRaw'

// xlsx minimo scritto a mano: celle di testo, numero, data con anno, data SENZA anno (come «6-8» scritto in una cella) e un'ora
const build = () => {
  const sheet = (rows: string) => `<?xml version="1.0"?><worksheet><sheetData>${rows}</sheetData></worksheet>`
  const files: Record<string, Uint8Array> = {
    'xl/workbook.xml': strToU8('<workbook xmlns:r="x"><sheets><sheet name="Programma" sheetId="1" r:id="rId1"/><sheet name="Scheda &amp; Gym" sheetId="2" r:id="rId2"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>'),
    'xl/sharedStrings.xml': strToU8('<sst><si><t>Esercizio</t></si><si><t>Rematore &amp; dip</t></si><si><r><t>Rip</t></r><r><t>etute</t></r></si></sst>'),
    // 0 = generale, 1 = d/m/yyyy (custom 164), 2 = d-mmm (builtin 16), 3 = h:mm (builtin 20)
    'xl/styles.xml': strToU8('<styleSheet><numFmts><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="16"/><xf numFmtId="20"/></cellXfs></styleSheet>'),
    'xl/worksheets/sheet1.xml': strToU8(sheet(
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>2</v></c></row>' +
      '<row r="3"><c r="A3" s="1"><v>46083</v></c><c r="B3"><v>12.5</v></c><c r="C3" t="b"><v>1</v></c></row>', // 46083 = 2026-03-02
    )),
    'xl/worksheets/sheet2.xml': strToU8(sheet(
      '<row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1" s="2"><v>46240</v></c><c r="C1" s="3"><v>0.3125</v></c><c r="D1"><v>0.30000000000000004</v></c></row>', // 46240 = 2026-08-06
    )),
  }
  return zipSync(files)
}

describe('xlsx come mostrato', () => {
  it('data senza anno → giorno-mese (come scritta), data con anno → ISO, ora → hh:mm', () => {
    const sheets = readXlsxDisplayed(build())
    expect(sheets.map((s) => s.sheet)).toEqual(['Programma', 'Scheda & Gym'])
    const txt = sheetsToText(sheets)
    expect(txt).toBe('### Programma\nEsercizio,Ripetute,\n,,\n2026-03-02,12.5,true\n\n### Scheda & Gym\nRematore & dip,6-8,07:30,0.3')
  })
  it('legge le celle unite', () => {
    const files = {
      'xl/workbook.xml': strToU8('<workbook xmlns:r="x"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData><row r="5"><c r="A5" t="inlineStr"><is><t>Superset</t></is></c></row></sheetData><mergeCells count="1"><mergeCell ref="A5:A6"/></mergeCells></worksheet>'),
    }
    expect(readXlsxDisplayed(zipSync(files))[0].merges).toEqual([{ r0: 4, c0: 0, r1: 5, c1: 0 }])
  })
  it('un file non xlsx lancia', () => {
    expect(() => readXlsxDisplayed(strToU8('non zip'))).toThrow()
  })
  it('elenca i fogli con contenuto e importa solo quelli scelti', async () => {
    const f = new File([build()], 'piano.xlsx')
    expect(await listXlsxSheets(f)).toEqual([{ name: 'Programma', rows: 2 }, { name: 'Scheda & Gym', rows: 1 }])
    const only = await xlsxToText(f, ['Scheda & Gym'])
    expect(only).toBe('### Scheda & Gym\nRematore & dip,6-8,07:30,0.3')
    expect(only).not.toContain('Programma')
    expect((await xlsxToText(f)).includes('### Programma')).toBe(true)
    await expect(xlsxToText(f, ['Inesistente'])).rejects.toThrow(/vuoti/)
  })
})
