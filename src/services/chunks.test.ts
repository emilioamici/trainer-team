import { describe, expect, it } from 'vitest'
import { mergeAiJson, splitRows } from './chunks'

const sheet = (n: number, title = '### Foglio1') => [title, 'Data,Allenamento', ...Array.from({ length: n }, (_, i) => `2026-01-${i + 1},Corsa ${i + 1}`)].join('\n')

describe('splitRows', () => {
  it('un file corto resta intero', () => { expect(splitRows(sheet(10), 40)).toEqual([sheet(10)]) })
  it('divide e ripete titolo e intestazione', () => {
    const c = splitRows(sheet(95), 40)
    expect(c).toHaveLength(3)
    for (const x of c) expect(x.startsWith('### Foglio1\nData,Allenamento\n')).toBe(true)
    expect(c.join('\n').match(/Corsa \d+/g)).toHaveLength(95)
  })
  it('più fogli: i blocchi non mescolano i fogli', () => {
    const c = splitRows(sheet(30, '### A') + '\n' + sheet(30, '### B'), 40)
    expect(c).toHaveLength(2)
    expect(c[0]!.startsWith('### A')).toBe(true)
    expect(c[1]!.startsWith('### B')).toBe(true)
  })
  it('CSV senza titolo: la prima riga è l’intestazione', () => {
    const csv = ['d,a', ...Array.from({ length: 50 }, (_, i) => `x${i},y`)].join('\n')
    const c = splitRows(csv, 20)
    expect(c).toHaveLength(3)
    expect(c.every((x) => x.startsWith('d,a\n'))).toBe(true)
  })
})

describe('mergeAiJson', () => {
  it('concatena le sessioni e tiene il resto del primo', () => {
    const m = JSON.parse(mergeAiJson([JSON.stringify({ format: 'f', sessions: [{ a: 1 }] }), JSON.stringify({ format: 'f', sessions: [{ a: 2 }, { a: 3 }] })]))
    expect(m.format).toBe('f')
    expect(m.sessions).toHaveLength(3)
  })
  it('le schede spezzate su più blocchi tornano una sola', () => {
    const a = JSON.stringify({ sessions: [], sheets: [{ name: 'Scheda 1', blocks: [{ title: 'A' }] }] })
    const b = JSON.stringify({ sessions: [], sheets: [{ name: 'scheda 1', blocks: [{ title: 'B' }] }, { name: 'Scheda 2', blocks: [{ title: 'C' }] }] })
    const m = JSON.parse(mergeAiJson([a, b]))
    expect(m.sheets).toHaveLength(2)
    expect(m.sheets[0].blocks.map((x: { title: string }) => x.title)).toEqual(['A', 'B'])
  })
  it('una parte non valida dà un errore con il numero', () => {
    expect(() => mergeAiJson(['{"sessions":[]}', 'rotto'])).toThrow(/parte 2 di 2/)
  })
})
