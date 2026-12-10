/**
 * Template Excel vuoto con la stessa struttura che `readExcelPlan` legge senza AI:
 *  - foglio «PROGRAMMA <anno>»: una riga per giorno dell'anno (mese, settimana, giorno, giorno della settimana, allenamento, risultato, sensazioni);
 *  - foglio «SCHEDE»: «GIORNO 1, 2, 3» con Modalità · Esercizio · Set · Reps · Carico · Recupero · Note.
 * Il file è scritto a mano (fflate): niente librerie in più.
 */
import { strToU8, zipSync } from 'fflate'

type Val = string | number | null
interface Row { cells: Val[]; style?: number }
interface SheetDef { name: string; rows: Row[]; widths: number[]; merges?: string[]; freeze?: boolean; validation?: { range: string; list: string[] } }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const colName = (i: number) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s }

const sheetXml = (d: SheetDef) => {
  const rows = d.rows.map((r, i) => {
    const cells = r.cells.map((v, c) => {
      const ref = `${colName(c)}${i + 1}`, s = r.style ? ` s="${r.style}"` : ''
      if (v === null || v === '') return r.style ? `<c r="${ref}"${s}/>` : ''
      return typeof v === 'number' ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
    }).join('')
    return `<row r="${i + 1}">${cells}</row>`
  }).join('')
  const pane = d.freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''
  const cols = d.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')
  const merges = d.merges?.length ? `<mergeCells count="${d.merges.length}">${d.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''
  const dv = d.validation ? `<dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="${d.validation.range}"><formula1>"${esc(d.validation.list.join(','))}"</formula1></dataValidation></dataValidations>` : ''
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData>${merges}${dv}</worksheet>`
}

/** 0 normale · 1 intestazione (grassetto, sfondo) · 2 titolo scheda (grassetto) · 3 testo a capo */
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

const LABELS = {
  it: {
    months: ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'],
    week: ['D', 'L', 'M', 'M', 'G', 'V', 'S'],
    program: 'PROGRAMMA', head: ['M', 'S', 'G', '', 'ALLENAMENTO', 'RISULTATO', 'SENSAZIONI'],
    sheets: 'SCHEDE', day: 'GIORNO', gymHead: ['Modalità', 'Esercizio', 'Set', 'Reps', 'Carico', 'Recupero', 'Note'], modes: ['Superset', 'Triset', 'Circuito'],
  },
  en: {
    months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
    week: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    program: 'PROGRAM', head: ['M', 'W', 'D', '', 'WORKOUT', 'RESULT', 'FEELING'],
    sheets: 'SHEETS', day: 'DAY', gymHead: ['Mode', 'Exercise', 'Sets', 'Reps', 'Load', 'Rest', 'Notes'], modes: ['Superset', 'Triset', 'Circuit'],
  },
}

export const GYM_DAYS = 3
const GYM_ROWS = 10

/** I fogli del template (esportati per i test). */
export const templateSheets = (year: number, lang: 'it' | 'en' = 'it'): SheetDef[] => {
  const L = LABELS[lang]
  const prog: Row[] = [{ cells: L.head, style: 1 }]
  let week = 0
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    const wd = d.getUTCDay(), day = d.getUTCDate()
    if (week === 0 || wd === 1) week++
    prog.push({ cells: [day === 1 ? L.months[d.getUTCMonth()]! : null, week === 1 && day === 1 || wd === 1 ? week : null, day, L.week[wd]!, null, null, null], style: 3 })
  }
  const gym: Row[] = [], merges: string[] = []
  for (let g = 1; g <= GYM_DAYS; g++) {
    const top = gym.length + 1
    gym.push({ cells: [`${L.day} ${g}`], style: 2 }); merges.push(`A${top}:G${top}`)
    gym.push({ cells: L.gymHead, style: 1 })
    for (let i = 0; i < GYM_ROWS; i++) gym.push({ cells: [] })
    gym.push({ cells: [] })
  }
  return [
    { name: `${L.program} ${year}`, rows: prog, widths: [6, 5, 5, 4, 60, 40, 40], freeze: true },
    { name: L.sheets, rows: gym, widths: [12, 32, 7, 10, 10, 10, 30], merges, validation: { range: `A1:A${gym.length}`, list: L.modes } },
  ]
}

/** Il file .xlsx del template, pronto da scaricare. */
export const buildExcelTemplate = (year: number, lang: 'it' | 'en' = 'it'): Uint8Array => {
  const sheets = templateSheets(year, lang)
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(STYLES),
  }
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(s)) })
  return zipSync(files)
}
