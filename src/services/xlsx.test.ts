import { describe, expect, it } from 'vitest'
import { isOldExcel, isXlsx, sheetsToText, xlsxToText } from './xlsx'

// piccolo file .xlsx (un foglio «Settimana 1», 2 righe) codificato in base64
const XLSX_B64 = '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'
const file = () => new File([Uint8Array.from(atob(XLSX_B64), (c) => c.charCodeAt(0))], 'piano.xlsx')

describe('Excel → testo', () => {
  it('riconosce i formati', () => {
    expect(isXlsx({ name: 'A.XLSX', type: '' })).toBe(true); expect(isXlsx({ name: 'a.csv', type: '' })).toBe(false)
    expect(isOldExcel({ name: 'a.xls', type: '' })).toBe(true); expect(isOldExcel({ name: 'a.xlsx', type: '' })).toBe(false)
  })
  it('un foglio diventa CSV con il nome come titolo, virgolette dove servono e senza righe/colonne vuote in fondo', () => {
    const txt = sheetsToText([
      { sheet: 'S1', data: [['Giorno', 'Note'], ['Lun', 'Ripetute, 6 x 800 "forte"'], [null, null, null], []] },
      { sheet: 'Vuoto', data: [[null]] },
      { sheet: 'S2', data: [[new Date(2027, 0, 5), 12, true]] },
    ])
    expect(txt).toBe('### S1\nGiorno,Note\nLun,"Ripetute, 6 x 800 ""forte"""\n\n### S2\n2027-01-05,12,true')
  })
  it('legge un vero file .xlsx', async () => {
    const txt = await xlsxToText(file())
    expect(txt).toBe("### Settimana 1\nGiorno,Allenamento,12\nLunedì,\"Ripetute 6 x 800, recupero 2'\",")
  })
  it('file non valido: errore chiaro', async () => {
    await expect(xlsxToText(new File(['non è excel'], 'x.xlsx'))).rejects.toThrow(/Non riesco a leggere/)
  })
})
