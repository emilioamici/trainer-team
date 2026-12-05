import { beforeAll, describe, expect, it } from 'vitest'
import { setLangPref } from '../i18n'
import { blankSession, newAthlete, newDb, parseRegistry, upsertSession, emptyRegistry, upsertEntry, mergeRegistry } from './db'
import { monthRecap, recapText } from './recap'
import type { SessionStatus } from '../types'

const db = () => {
  let d = newDb(newAthlete('Giulia'), 'c')
  const add = (date: string, status: SessionStatus) => { d = upsertSession(d, { ...blankSession(date, 'coach'), title: 'x', status }, 'c') }
  add('2027-01-05', 'done'); add('2027-01-12', 'partial'); add('2027-01-19', 'skipped'); add('2027-01-26', 'planned'); add('2027-02-02', 'done'); add('2026-12-31', 'done')
  return d
}

describe('riepilogo mensile', () => {
  beforeAll(() => setLangPref('it'))
  it('conta solo le lezioni svolte del mese', () => {
    const r = monthRecap(db(), '2027-01-15', 30)
    expect(r.dates).toEqual(['2027-01-05', '2027-01-12']); expect(r.lessons).toBe(2); expect(r.total).toBe(60)
  })
  it('senza tariffa non c’è il totale', () => { expect(monthRecap(db(), '2027-01-01').total).toBeUndefined() })
  it('testo: lezioni, totale e scadenza il 10 del mese dopo', () => {
    const txt = recapText('Giulia', monthRecap(db(), '2027-01-01', 30), 'Coach Fra')
    expect(txt).toMatch(/Giulia/); expect(txt).toMatch(/2 lezioni/); expect(txt).toMatch(/2 × .*30.* = .*60/); expect(txt).toMatch(/10 febbraio/); expect(txt).toMatch(/— Coach Fra/)
    expect(recapText('G', monthRecap(db(), '2027-03-01', 30))).toMatch(/Nessuna lezione/)
  })
})

describe('tariffa nel registro', () => {
  const entry = { athleteId: 'a1', name: 'A', focus: '', email: null, fileId: null, addedAt: '', invitedAt: null, updatedAt: '2027-01-01T00:00:00.000Z' }
  it('si legge, si ripulisce e sopravvive al merge', () => {
    const r = upsertEntry(emptyRegistry(), { ...entry, rate: 35 })
    expect(parseRegistry(JSON.parse(JSON.stringify(r))).athletes[0].rate).toBe(35)
    const bad = parseRegistry({ athletes: [{ ...entry, rate: -5 }, { ...entry, athleteId: 'a2', rate: 'x' }] })
    expect(bad.athletes.every((a) => a.rate === undefined)).toBe(true)
    expect(mergeRegistry(r, emptyRegistry()).athletes[0].rate).toBe(35)
  })
})
