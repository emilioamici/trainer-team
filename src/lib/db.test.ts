import { describe, expect, it } from 'vitest'
import { blankGoal, setChosenSlots, mergeSession, parseSlot, parseSlots, blankSession, mergeDb, mergeRegistry, newAthlete, newDb, parseDb, periodStats, placeholderDb, removeEntry, removeSession, setLog, updateAthlete, upsertEntry, upsertSession, emptyRegistry, parseRegistry, applyTemplate, cloneBlocks, parseTemplate, removeTemplate, templateFromSession, upsertTemplate, putSheet, dropSheet, sheetFromTemplate, parseSession } from './db'
import { sampleDb } from './sample'
import { athleteMascotOf, parseMascot } from './mascots'

const mk = () => newDb(newAthlete('Test'), 'x')
const sess = (db: ReturnType<typeof mk>, date = '2026-03-02') => {
  const s = { ...blankSession(date, 'coach'), title: 'Corsa' }
  return { db: upsertSession(db, s, 'x'), id: s.id }
}
const wait = () => new Promise((r) => setTimeout(r, 5))

describe('scheda scelta dall’atleta e obiettivi', () => {
  it('schede scelte: si leggono (anche nel vecchio formato a un numero), stanno nella parte «log» e non passano ai duplicati', () => {
    let db = parseDb({ athlete: { name: 'A' }, sessions: [{ id: 's1', date: '2026-03-02', title: 'x', discipline: 'potenziamento', chosenSheet: 2, planUpdatedAt: '2026-01-01', logUpdatedAt: '2026-01-01' }] })
    expect(db.sessions[0].chosenSlots).toEqual([2])
    db = setChosenSlots(db, 's1', [4, 1, 2, 4], 'a')
    expect(db.sessions[0].chosenSlots).toEqual([1, 2, 4])
    expect(parseDb(JSON.parse(JSON.stringify(db))).sessions[0].chosenSlots).toEqual([1, 2, 4])
    const coach = { ...db.sessions[0], title: 'nuovo titolo', chosenSlots: undefined, planUpdatedAt: '2099-01-01', logUpdatedAt: '2026-01-01' }
    const m = mergeSession(db.sessions[0], coach)
    expect(m.title).toBe('nuovo titolo'); expect(m.chosenSlots).toEqual([1, 2, 4])
    expect(setChosenSlots(db, 's1', [], 'a').sessions[0].chosenSlots).toBeUndefined()
  })
  it('gara: disciplina valida, sopravvive al parse', () => {
    const g = blankGoal('2026-04-12', 'athlete')
    expect(g.discipline).toBe('gara')
    const db = parseDb({ athlete: { name: 'A' }, sessions: [{ ...g, title: 'Maratona', target: { distance: '42.2 km', duration: '3:30:00' } }] })
    expect(db.sessions[0]).toMatchObject({ discipline: 'gara', title: 'Maratona', target: { distance: '42.2 km', duration: '3:30:00' } })
  })
})

describe('schede: cinque posti', () => {
  it('i posti validi sono 1-5', () => {
    expect([0, 1, 5, 6, '3', undefined].map(parseSlot)).toEqual([undefined, 1, 5, undefined, undefined, undefined])
    expect(parseDb({ athlete: { name: 'A' }, strengthSheets: [{ slot: 5, name: 'Quinta' }, { slot: 6, name: 'No' }] }).strengthSheets?.map((x) => x.slot)).toEqual([5])
    expect(parseDb({ athlete: { name: 'A' }, sessions: [{ date: '2026-03-02', title: 'x', discipline: 'potenziamento', sheet: 4 }] }).sessions[0].sheetSlots).toEqual([4])
    expect(parseDb({ athlete: { name: 'A' }, sessions: [{ date: '2026-03-02', title: 'x', discipline: 'potenziamento', sheetSlots: [4, 1, 9] }] }).sessions[0].sheetSlots).toEqual([1, 4])
    expect([undefined, [], [7], 3, [3, 3, 2]].map(parseSlots)).toEqual([undefined, undefined, undefined, [3], [2, 3]])
  })
})

describe('parseDb', () => {
  it('normalizza i campi mancanti', () => {
    const db = parseDb({ sessions: [{ date: '2026-03-02', title: 'x', blocks: [{ title: 'b' }] }], athlete: { name: 'Anna' } })
    expect(db.sessions[0].status).toBe('planned')
    expect(db.sessions[0].blocks[0].phase).toBe('main')
    expect(db.athlete.athleteCanEdit).toBe(false)
  })
  it('stravaEnabled: solo true viene conservato', () => {
    expect(parseDb({ athlete: { name: 'A', stravaEnabled: true } }).athlete.stravaEnabled).toBe(true)
    expect(parseDb({ athlete: { name: 'A', stravaEnabled: 'si' } }).athlete.stravaEnabled).toBeUndefined()
    expect(parseDb({ athlete: { name: 'A' } }).athlete.stravaEnabled).toBeUndefined()
  })
  it('scarta sessioni senza data valida e rifiuta versioni future', () => {
    expect(parseDb({ sessions: [{ title: 'x' }] }).sessions).toHaveLength(0)
    expect(() => parseDb({ schemaVersion: 99 })).toThrow()
    expect(() => parseDb(null)).toThrow()
  })
  it('round-trip senza perdere campi', () => {
    const { db } = sess(mk())
    expect(parseDb(JSON.parse(JSON.stringify(db)))).toEqual(db)
  })
  it('limita RPE a 1-10', () => {
    const db = parseDb({ sessions: [{ date: '2026-03-02', feedback: { rpe: 15 }, status: 'done' }] })
    expect(db.sessions[0].feedback?.rpe).toBe(10)
  })
})

describe('mergeDb', () => {
  it('unisce sessioni aggiunte su due dispositivi senza perderne', () => {
    const base = mk()
    const a = sess(base, '2026-03-02').db
    const b = sess(base, '2026-03-03').db
    expect(mergeDb(a, b).sessions).toHaveLength(2)
  })
  it('coach e atleta sulla stessa sessione: piano e log si compongono', async () => {
    const { db: base, id } = sess(mk())
    await wait()
    const coach = upsertSession(base, { ...base.sessions[0], title: 'Corsa modificata dal coach' }, 'coach')
    await wait()
    const athlete = setLog(base, id, 'done', { rpe: 7, comment: 'ok', loggedAt: '' }, 'atleta')
    const m = mergeDb(coach, athlete)
    expect(m.sessions[0].title).toBe('Corsa modificata dal coach')
    expect(m.sessions[0].status).toBe('done')
    expect(m.sessions[0].feedback?.rpe).toBe(7)
    expect(mergeDb(athlete, coach)).toEqual(m)
  })
  it('le cancellazioni sono lapidi: vince la più recente', async () => {
    const { db: base, id } = sess(mk())
    await wait()
    const removed = removeSession(base, id, 'x')
    expect(mergeDb(base, removed).sessions).toHaveLength(0)
    await wait()
    const edited = upsertSession(removed, { ...base.sessions[0], title: 'Resuscitata' }, 'x')
    expect(mergeDb(removed, edited).sessions).toHaveLength(1)
  })
  it('non cancella mai per assenza', () => {
    const { db } = sess(mk())
    expect(mergeDb(db, mk()).sessions).toHaveLength(1)
  })
  it('è idempotente e commutativa', () => {
    const a = sess(mk(), '2026-03-02').db
    const b = sess(mk(), '2026-03-09').db
    const m = mergeDb(a, b)
    expect(mergeDb(m, b)).toEqual(m)
    expect(mergeDb(b, a).sessions.map((s) => s.id).sort()).toEqual(m.sessions.map((s) => s.id).sort())
  })
})

describe('registro del coach', () => {
  it('merge per atleta con lapidi', async () => {
    const e = { athleteId: 'a1', name: 'A', focus: '', email: null, fileId: null, addedAt: '', invitedAt: null, updatedAt: '' }
    const r1 = upsertEntry(emptyRegistry(), e)
    const r2 = upsertEntry(emptyRegistry(), { ...e, athleteId: 'a2', name: 'B' })
    expect(mergeRegistry(r1, r2).athletes).toHaveLength(2)
    await wait()
    const gone = removeEntry(r1, 'a1')
    expect(mergeRegistry(gone, r1).athletes).toHaveLength(0)
  })
})

describe('statistiche e demo', () => {
  it('la demo copre 3 settimane con sessioni completate e pianificate', () => {
    const db = sampleDb(1)
    expect(db.sessions.length).toBeGreaterThan(15)
    expect(db.sessions.some((s) => s.status === 'planned')).toBe(true)
    const st = periodStats(db.sessions)
    expect(st.done).toBeGreaterThan(5)
    expect(st.avgRpe).not.toBeNull()
    expect(parseDb(JSON.parse(JSON.stringify(db)))).toEqual(db)
  })
  it('periodStats somma minuti e km solo di sessioni svolte', () => {
    const st = periodStats([
      { ...blankSession('2026-03-02', 'coach'), status: 'done', feedback: { durationMin: 60, distanceKm: 10, rpe: 6, loggedAt: '' } },
      { ...blankSession('2026-03-03', 'coach'), status: 'skipped', feedback: { durationMin: 99, loggedAt: '' } },
    ])
    expect(st).toMatchObject({ minutes: 60, km: 10, done: 1, skipped: 1, avgRpe: 6 })
  })
})

describe('segnaposto di un piano che esiste già su Drive', () => {
  it('nel merge vince sempre il profilo remoto (colore, icona, orari non si perdono)', () => {
    const remote = mk()
    remote.athlete = { ...remote.athlete, name: 'Gruppo A', color: 'blue', icon: 'trophy', targetKind: 'group', scheduleSlots: [{ id: 's', day: 'Lunedì', startTime: '15:00', endTime: '16:00' }] }
    const placeholder = placeholderDb({ ...newAthlete('Gruppo A'), id: remote.athlete.id }, 'x') // profilo vuoto, creato "adesso"
    for (const m of [mergeDb(placeholder, remote), mergeDb(remote, placeholder)]) {
      expect(m.athlete).toMatchObject({ color: 'blue', icon: 'trophy', targetKind: 'group' })
      expect(m.athlete.scheduleSlots).toHaveLength(1)
    }
  })
  it('una modifica locale successiva batte invece il segnaposto', async () => {
    const placeholder = placeholderDb(newAthlete('Io'), 'x')
    const remote = mk() // creato prima della modifica: se fosse dopo, a pari millisecondo potrebbe risultare più recente
    await wait()
    const edited = updateAthlete(placeholder, { name: 'Luca' }, 'x')
    expect(mergeDb(edited, remote).athlete.name).toBe('Luca')
  })
})

describe('mascotte dell’atleta', () => {
  it('parseMascot accetta solo gli id noti; senza scelta vale la predefinita', () => {
    expect(parseMascot('atleta-f')).toBe('atleta-f'); expect(parseMascot('atleta')).toBe('atleta')
    for (const bad of ['', 'coach', 'ATLETA-F', 3, null, undefined, {}]) expect(parseMascot(bad)).toBeUndefined()
    expect(athleteMascotOf(undefined)).toBe('atleta'); expect(athleteMascotOf('boh')).toBe('atleta'); expect(athleteMascotOf('atleta-f')).toBe('atleta-f')
  })
  it('la scelta del coach sopravvive a salvataggio, rilettura (cache/Drive) e unione', () => {
    const old = mk()
    const chosen = updateAthlete(old, { mascot: 'atleta-f' }, 'coach')
    expect(parseDb(JSON.parse(JSON.stringify(chosen))).athlete.mascot).toBe('atleta-f')
    const stale = { ...old, athlete: { ...old.athlete, updatedAt: '2020-01-01T00:00:00.000Z' } }
    expect(mergeDb(stale, chosen).athlete.mascot).toBe('atleta-f')
    expect(mergeDb(chosen, stale).athlete.mascot).toBe('atleta-f')
  })
  it('un valore sconosciuto in un file viene scartato', () => {
    expect(parseDb({ athlete: { name: 'Anna', mascot: 'drago' }, sessions: [] }).athlete.mascot).toBeUndefined()
    expect(parseDb({ athlete: { name: 'Anna' }, sessions: [] }).athlete.mascot).toBeUndefined()
  })
  it('anche il registro del coach conserva la scelta', () => {
    const e = { athleteId: 'a-1', name: 'Anna', focus: '', email: null, fileId: null, addedAt: '2026-01-01T00:00:00.000Z', invitedAt: null, updatedAt: '2026-01-01T00:00:00.000Z', mascot: 'atleta-f' as const }
    const r = parseRegistry(JSON.parse(JSON.stringify(upsertEntry(emptyRegistry(), e))))
    expect(r.athletes[0].mascot).toBe('atleta-f')
    expect(parseRegistry({ athletes: [{ ...e, mascot: 'x' }] }).athletes[0].mascot).toBeUndefined()
  })
})

describe('modelli di allenamento', () => {
  const sess = () => {
    const base = blankSession('2026-03-02', 'coach')
    return { ...base, title: 'Forza & Core', discipline: 'potenziamento' as const, coachNotes: 'Controllo', status: 'done' as const, attendance: ['A'],
      feedback: { rpe: 7, loggedAt: 'x' },
      blocks: [
        { id: 'b1', phase: 'main' as const, title: 'Squat', sets: '4', reps: '6', supersetId: 'ss1' },
        { id: 'b2', phase: 'main' as const, title: 'Trazioni', sets: '4', reps: '6', supersetId: 'ss1' },
        { id: 'b3', phase: 'cooldown' as const, title: 'Stretching' },
      ] }
  }
  it('un allenamento diventa un modello senza data, stato, feedback né presenze, con id nuovi', () => {
    const s = sess(); const tpl = templateFromSession(s, '  Forza standard ')
    expect(tpl.name).toBe('Forza standard'); expect(tpl.id).toMatch(/^tpl-/); expect(tpl.blocks.length).toBe(3)
    expect(tpl.blocks.map((b) => b.id)).not.toContain('b1')
    expect(JSON.stringify(tpl)).not.toMatch(/feedback|attendance|2026-03-02|"status"/)
    expect(tpl.blocks[0].supersetId).toBe(tpl.blocks[1].supersetId); expect(tpl.blocks[0].supersetId).not.toBe('ss1')
  })
  it('applicato a un allenamento nuovo copia titolo, disciplina, note e blocchi (id nuovi), tenendo la data', () => {
    const tpl = templateFromSession(sess(), 'Forza standard')
    const fresh = blankSession('2026-04-10', 'coach')
    const a = applyTemplate(fresh, tpl); const b = applyTemplate(fresh, tpl)
    expect(a.date).toBe('2026-04-10'); expect(a.id).toBe(fresh.id); expect(a.title).toBe('Forza standard'); expect(a.discipline).toBe('potenziamento'); expect(a.coachNotes).toBe('Controllo')
    expect(a.blocks.map((x) => x.title)).toEqual(['Squat', 'Trazioni', 'Stretching'])
    expect(a.blocks.map((x) => x.id)).not.toEqual(b.blocks.map((x) => x.id)) // ogni applicazione ha id propri
    expect(a.blocks[0].supersetId).toBe(a.blocks[1].supersetId); expect(a.blocks[0].supersetId).not.toBe(b.blocks[0].supersetId)
  })
  it('cloneBlocks tiene separati i superset diversi', () => {
    const c = cloneBlocks([{ id: 'a', phase: 'main', title: '1', supersetId: 'x' }, { id: 'b', phase: 'main', title: '2', supersetId: 'x' }, { id: 'c', phase: 'main', title: '3', supersetId: 'y' }])
    expect(c[0].supersetId).toBe(c[1].supersetId); expect(c[2].supersetId).not.toBe(c[0].supersetId)
  })
  it('lettura con validazione: nome obbligatorio, disciplina e blocchi corretti, valori strani scartati', () => {
    expect(parseTemplate({ id: 't1', name: '  ', blocks: [] })).toBeNull()
    expect(parseTemplate({ name: 'x' })).toBeNull(); expect(parseTemplate('x')).toBeNull()
    const t = parseTemplate({ id: 't1', name: 'A'.repeat(200), discipline: 'drago', blocks: [{ title: 'ok', phase: 'main' }, 7, null] })!
    expect(t.name.length).toBe(80); expect(t.discipline).toBe('potenziamento'); expect(t.blocks.length).toBe(1)
  })
  it('sopravvive al salvataggio/rilettura del registro; un registro vecchio senza modelli si legge come vuoto', () => {
    const r = upsertTemplate(emptyRegistry(), templateFromSession(sess(), 'M1'))
    const back = parseRegistry(JSON.parse(JSON.stringify(r)))
    expect(back.templates.map((x) => x.name)).toEqual(['M1']); expect(back.templates[0].blocks.length).toBe(3)
    expect(parseRegistry({ athletes: [] }).templates).toEqual([])
  })
  it('unione tra dispositivi: i modelli di entrambi restano, vince l’ultima modifica; la cancellazione vale per tutti', async () => {
    const t1 = templateFromSession(sess(), 'M1'); const t2 = templateFromSession(sess(), 'M2')
    const A = upsertTemplate(emptyRegistry(), t1); await wait()
    const B = upsertTemplate(emptyRegistry(), t2)
    const m = mergeRegistry(A, B)
    expect(m.templates.map((x) => x.name).sort()).toEqual(['M1', 'M2'])
    await wait(); const renamed = upsertTemplate(A, { ...t1, name: 'M1 nuovo' })
    expect(mergeRegistry(m, renamed).templates.find((x) => x.id === t1.id)!.name).toBe('M1 nuovo')
    // il dispositivo B cancella M1: un dispositivo vecchio che ce l'ha ancora non la fa riapparire
    await wait(); const withoutM1 = removeTemplate(m, t1.id)
    expect(mergeRegistry(withoutM1, A).templates.map((x) => x.name)).toEqual(['M2'])
    expect(mergeRegistry(A, withoutM1).templates.map((x) => x.name)).toEqual(['M2'])
  })
  it('un file scritto da un client vecchio (senza il campo modelli) non cancella i modelli già presenti', () => {
    const local = upsertTemplate(emptyRegistry(), templateFromSession(sess(), 'M1'))
    const staleRemote = parseRegistry({ athletes: [], coachName: '', updatedAt: '2099-01-01T00:00:00.000Z' }) // più recente, ma senza modelli
    expect(mergeRegistry(local, staleRemote).templates.map((x) => x.name)).toEqual(['M1'])
  })
  it('upsert dello stesso id aggiorna, non duplica; il limite massimo vale', () => {
    const t = templateFromSession(sess(), 'M1')
    expect(upsertTemplate(upsertTemplate(emptyRegistry(), t), { ...t, name: 'M1b' }).templates.map((x) => x.name)).toEqual(['M1b'])
    let r = emptyRegistry(); for (let i = 0; i < 105; i++) r = upsertTemplate(r, { ...t, id: 'tpl-' + i, name: 'M' + i })
    expect(r.templates.length).toBe(100)
  })
})

describe('discipline, obiettivo dei fondi e schede di potenziamento', () => {
  const raw = (o: object) => ({ id: 's1', date: '2026-03-02', title: 'X', blocks: [], ...o })
  it('le vecchie discipline si traducono nelle cinque attuali', () => {
    const d = (x: unknown) => parseSession(raw({ discipline: x }))!.discipline
    expect(d('fondo_veloce')).toBe('fondo_veloce'); expect(d('corsa_intervalli')).toBe('corsa_intervalli')
    expect(d('run_long')).toBe('fondo_lento'); expect(d('run_quality')).toBe('corsa_intervalli'); expect(d('recovery')).toBe('fondo_lento')
    expect(d('strength')).toBe('potenziamento'); expect(d('hyrox')).toBe('potenziamento'); expect(d(undefined)).toBe('potenziamento')
  })
  it('obiettivo e scheda della sessione si leggono e si ripuliscono', () => {
    const s = parseSession(raw({ discipline: 'fondo_lento', target: { distance: ' 10 km ', pace: '6:00 /km', x: 1 }, sheet: 2 }))!
    expect(s.target).toEqual({ distance: '10 km', pace: '6:00 /km' }); expect(s.sheetSlots).toEqual([2])
    const t = parseSession(raw({ target: { distance: '' }, sheet: 7 }))!
    expect(t.target).toBeUndefined(); expect(t.sheetSlots).toBeUndefined()
  })
  it('le schede condivise: poste, sostituite, tolte con lapide, unite tra copie', () => {
    const tpl = { id: 'tpl-1', name: 'Gambe', discipline: 'potenziamento' as const, coachNotes: 'n', blocks: [{ id: 'b1', phase: 'main' as const, title: 'Squat', sets: '4' }], updatedAt: '' }
    let db = putSheet(mk(), sheetFromTemplate(tpl, 1), 'c')
    expect(db.strengthSheets).toHaveLength(1); expect(db.strengthSheets![0]).toMatchObject({ id: 'sheet-1', slot: 1, name: 'Gambe', notes: 'n' })
    expect(db.strengthSheets![0].blocks[0].id).not.toBe('b1') // blocchi copiati con id nuovi
    db = putSheet(db, sheetFromTemplate({ ...tpl, name: 'Spalle' }, 1), 'c'); expect(db.strengthSheets).toHaveLength(1); expect(db.strengthSheets![0].name).toBe('Spalle')
    db = putSheet(db, sheetFromTemplate(tpl, 3), 'c'); expect(db.strengthSheets!.map((x) => x.slot)).toEqual([1, 3])
    expect(parseDb(JSON.parse(JSON.stringify(db))).strengthSheets).toHaveLength(2)
    const gone = dropSheet(db, 1, 'c'); expect(gone.strengthSheets!.map((x) => x.slot)).toEqual([3]); expect(gone.deleted['sheet-1']).toBeTruthy()
    // una copia vecchia che ha ancora la scheda 1 non la fa tornare
    expect(mergeDb(gone, db).strengthSheets!.map((x) => x.slot)).toEqual([3])
    // rimessa dopo la lapide, vince
    expect(mergeDb(putSheet(gone, sheetFromTemplate(tpl, 1), 'c'), db).strengthSheets!.map((x) => x.slot)).toEqual([1, 3])
  })
})
