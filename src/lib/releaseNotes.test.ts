import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHANGELOG } from './changelog'
import { releaseNotes } from './releaseNotes'

describe('note di release dal changelog', () => {
  const log = [{ version: '1.0.9', date: '2026-12-02', title: { it: 'Titolo', en: 'Title' }, items: [{ it: 'Voce uno', en: 'Item one' }, { it: 'Voce due', en: 'Item two' }] }]
  it('titolo bilingue, data e le voci in italiano e in inglese', () => {
    const n = releaseNotes('1.0.9', log)!
    expect(n.split('\n')[0]).toBe('## Titolo · Title')
    expect(n).toContain('_2026-12-02_')
    expect(n).toMatch(/### Italiano\n- Voce uno\n- Voce due\n/); expect(n).toMatch(/### English\n- Item one\n- Item two\n/)
  })
  it('versione senza voce: null (lo script esce con errore)', () => { expect(releaseNotes('9.9.9', log)).toBeNull() })
  it('la versione corrente di package.json ha le note, quindi la release si può creare', () => {
    const v = (JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8')) as { version: string }).version
    const n = releaseNotes(v, CHANGELOG)
    expect(n).not.toBeNull(); expect(n!.length).toBeGreaterThan(80)
  })
})
