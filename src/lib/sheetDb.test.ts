import { describe, expect, it } from 'vitest'
import { newAthlete, newDb, parseDb } from './db'
import { doneColorOf, formatFeedbackRow, mergeSheetSessions, parseCellDate, parseGymSheet, parseProgramSheet, serialToIso } from './sheetDb'
import type { SheetSlot } from '../types'

describe('sheetDb', () => {
  it('converte i seriali data di Google Sheets in YYYY-MM-DD', () => {
    expect(serialToIso(46388)).toBe('2027-01-01')
    expect(serialToIso(46397)).toBe('2027-01-10')
    expect(parseCellDate(46388, 2027)).toBe('2027-01-01')
    expect(parseCellDate('dom 10 gen', 2027)).toBe('2027-01-10')
  })

  it('legge gli allenamenti da Programma 2027 e i feedback nelle colonne C:F', () => {
    const rows = [
      ['Amici Emilio'],
      ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach'],
      [46388, ''],
      [46397, 'Valencia 10k Iberçaja (10 km)', '10 km · 42\'', '4:12 /km', 'Fortissimo · RPE 9/10', 'Ottimo ritmo'],
      [46398, '8 km fondo lento'],
    ]
    const { athleteName, sessions } = parseProgramSheet('Programma 2027', rows)
    expect(athleteName).toBe('Amici Emilio')
    expect(sessions).toHaveLength(2)
    expect(sessions[0]).toMatchObject({
      date: '2027-01-10',
      sheetRow: 4,
      sheetName: 'Programma 2027',
      status: 'done',
      feedback: { distanceKm: 10, durationMin: 42, avgPace: '4:12 /km', rpe: 9, feel: 'great', comment: 'Ottimo ritmo' },
    })
    expect(sessions[1]).toMatchObject({
      date: '2027-01-11',
      sheetRow: 5,
      status: 'planned',
      discipline: 'fondo_lento',
    })
  })

  it('divide le ripetute in warm up, main set e cool down (anche più di 3 parti)', () => {
    const rows = [
      ['Data', 'Allenamento previsto'],
      [46393, '4 km fondo + 6x500 progressivi 1-6 re 1\'30" + 2 km defaticamento'],
      [46394, '4 km fondo + 10 km variati (1 km a 3 45 + 1 km a 4 30) + 1 km scrico'],
      [46395, '8 km fondo + 5x(100 forte + 100 lento)'],
      [46396, '2 km riscaldamento + 6x400 @3\'40" + 3 km medio + 4x200 + 2 km defaticamento'],
      [46397, '10 km scarico'],
    ]
    const { sessions } = parseProgramSheet('Programma 2027', rows)
    const phases = (i: number) => sessions[i].blocks.map((b) => b.phase)
    expect(sessions[0].blocks).toMatchObject([
      { id: 'sheet-2-b1', phase: 'warmup', title: '4 km fondo', distance: '4 km' },
      { id: 'sheet-2-b2', phase: 'main', title: '6x500 progressivi 1-6 re 1\'30"', sets: '6', distance: '500 m', rest: '1\'30"' },
      { id: 'sheet-2-b3', phase: 'cooldown', title: '2 km defaticamento', distance: '2 km' },
    ])
    expect(sessions[0].target).toBeUndefined()
    expect(phases(1)).toEqual(['warmup', 'main', 'cooldown'])
    expect(sessions[1].blocks[1].title).toBe('10 km variati (1 km a 3 45 + 1 km a 4 30)')
    expect(phases(2)).toEqual(['warmup', 'main'])
    expect(sessions[2].blocks[1].title).toBe('5x(100 forte + 100 lento)')
    expect(phases(3)).toEqual(['warmup', 'main', 'main', 'main', 'cooldown'])
    expect(sessions[4]).toMatchObject({ discipline: 'fondo_lento', blocks: [], target: { distance: '10 km' } })
  })

  it('legge le schede palestra ignorando le spunte x in colonna A', () => {
    const rows = [
      ['', 'SCHEDA PALESTRA 2027'],
      ['x', 'ATTIVAZIONE'],
      ['', 'Esercizio e variante', '', '', 'Serie', 'Reps / tempo', 'Recupero (s)', 'Carico'],
      ['', 'Rotazione toracica', '', '', '1', "60''", '0'],
      ['x', 'GIORNO 1'],
      ['', 'Esercizio e variante', '', '', 'Serie', 'Reps / tempo', 'Recupero (s)', 'Carico'],
      ['', 'Squat', '', '', '4', '8', "90''", '60 kg'],
    ]
    const sheets = parseGymSheet(rows)
    expect(sheets).toHaveLength(2)
    expect(sheets[0].name).toBe('Attivazione')
    expect(sheets[0].blocks[0].title).toBe('Rotazione toracica')
    expect(sheets[1].name).toBe('Giorno 1')
    expect(sheets[1].blocks[0]).toMatchObject({ title: 'Squat', sets: '4', reps: '8', rest: "90''", load: '60 kg' })
  })

  it('schede palestra: riga dell’esercizio, colonne dei carichi per settimana e «10-12» letto come data', () => {
    const rows = [
      ['x', 'GIORNO 1', '', '', '', '', '', '', '', 'CARICHI UTILIZZATI DAL CLIENTE'],
      ['', 'Esercizio e variante', '', '', 'Serie', 'Reps / tempo', 'Recupero (s)', 'Carico', 'Indicazioni del coach', '1° sett', '2° sett', '3° sett'],
      ['', 'Leg curl prono', '', '', 3, 46366, "75''", '', '', 30, '', '35'],
    ]
    const [sheet] = parseGymSheet(rows)
    expect(sheet.blocks[0]).toMatchObject({ title: 'Leg curl prono', reps: '10-12', sheetRow: 3, weekCol: 9, weeks: 3, loads: ['30', '', '35'] })
  })

  it('formatta correttamente il feedback per le colonne C, D, E, F nello stile del foglio', () => {
    const row = formatFeedbackRow({
      id: 'sheet-4',
      date: '2027-01-10',
      title: '12 km fondo lento',
      discipline: 'fondo_lento',
      blocks: [],
      coachNotes: '',
      createdBy: 'coach',
      planUpdatedAt: '',
      status: 'done',
      feedback: {
        distanceKm: 12.02,
        durationMin: 64,
        avgPace: '5:21 /km',
        splits: [{ pace: '5:17' }, { pace: '5:19' }],
        rpe: 7,
        feel: 'good',
        comment: 'Gambe leggere',
        loggedAt: '',
      },
      logUpdatedAt: '',
      updatedAt: '',
    })
    expect(row).toEqual([
      '12,02km Fondo lento > 5\'21" avg (5\'17" - 5\'19")',
      '5\'21"',
      'Bene · RPE 7/10',
      'Gambe leggere',
    ])

    const multi = formatFeedbackRow({
      id: 'sheet-5',
      date: '2027-01-12',
      title: 'Ripetute',
      discipline: 'fondo_lento',
      blocks: [],
      coachNotes: '',
      createdBy: 'coach',
      planUpdatedAt: '',
      status: 'done',
      feedback: {
        phases: {
          warmup: { distanceKm: 4, avgPace: '4:50', splits: [{ pace: '4:56' }, { pace: '4:48' }] },
          main: { distanceKm: 5, avgPace: '3:40' },
          cooldown: { distanceKm: 2, avgPace: '5:08' },
        },
        loggedAt: '',
      },
      logUpdatedAt: '',
      updatedAt: '',
    })
    expect(multi[0]).toBe(
      '4km Fondo > 4\'50" avg (4\'56" - 4\'48")\n5km Main set > 3\'40" avg\n2km Scarico > 5\'08" avg',
    )
    expect(multi[1]).toBe('W 4\'50" · M 3\'40" · C 5\'08"')
  })

  it('foglio 2027 del coach: esito in C, sensazioni dal menu a tendina, RPE nelle note, e si rilegge uguale', () => {
    const header = ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach', 'Q previsti km', 'F previsti km', 'M previsti km', 'D+ previsto m', 'Q svolti km']
    const base = { date: '2027-01-12', discipline: 'fondo_lento' as const, blocks: [], coachNotes: '', createdBy: 'coach' as const, planUpdatedAt: '', logUpdatedAt: '', updatedAt: '' }
    const done = formatFeedbackRow({ ...base, id: 'sheet-14', title: '12 km fondo lento', status: 'done', feedback: { distanceKm: 12, avgPace: '5:21 /km', rpe: 6, feel: 'great', comment: 'Gambe leggere', loggedAt: '' } }, 'coach2027')
    expect(done).toEqual(['Svolto', '5\'21"', 'Molto buone', 'RPE 6/10 · Gambe leggere'])
    const changed = formatFeedbackRow({ ...base, id: 'sheet-15', title: 'Ripetute', status: 'partial', feedback: { feel: 'tired', comment: 'Fatte 6 ripetute su 10', loggedAt: '' } }, 'coach2027')
    expect(changed).toEqual(['Altro', '', 'Negative', 'Fatte 6 ripetute su 10'])
    const skipped = formatFeedbackRow({ ...base, id: 'sheet-16', title: 'Fondo', status: 'skipped', feedback: { loggedAt: '' } }, 'coach2027')
    expect(skipped[0]).toBe('Non svolto')
    // saltato: le sensazioni inserite si scrivono lo stesso
    const skippedFeel = formatFeedbackRow({ ...base, id: 'sheet-17', title: 'Fondo', status: 'skipped', feedback: { feel: 'bad', comment: 'Febbre', loggedAt: '' } }, 'coach2027')
    expect(skippedFeel).toEqual(['Non svolto', '', 'Molto negative', 'Febbre'])

    const { sessions, style } = parseProgramSheet('Programma 2027', [
      ['Amici Emilio'],
      header,
      [46399, '12 km fondo lento', ...done],
      [46400, 'Ripetute 10x400', ...changed],
      [46401, 'Fondo 8 km', ...skipped],
    ])
    expect(style).toBe('coach2027')
    expect(sessions.map((x) => x.status)).toEqual(['done', 'partial', 'skipped'])
    expect(sessions[0].feedback).toMatchObject({ feel: 'great', rpe: 6, comment: 'Gambe leggere' })
    expect(sessions[1].feedback).toMatchObject({ feel: 'tired' })
  })

  it('foglio classico resta classico', () => {
    expect(parseProgramSheet('Programma 2026', [['Atleta'], ['Data', 'Allenamento previsto', 'Allenamento svolto']]).style).toBe('classic')
  })

  it('foglio 2027: riconosciuto dalle colonne dei volumi e righe scritte nel formato vecchio da riscrivere', () => {
    const header = ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach', 'Q previsti km', 'F previsti km', 'M previsti km', 'D+ previsto m', 'Q svolti km', 'F svolti km', 'M svolti km', 'D+ svolto m', 'Km verificati']
    const { style, sessions, fixRows } = parseProgramSheet('Programma 2027', [
      ['Amici Emilio'],
      header,
      [46388, 'Riposo'],
      [46389, '10 km scarico', 'Scarico > 4\'58" avg', '4\'58"', 'Bene · RPE 3/10', 'Tutto ok'],
      [46390, '4 km fondo', 'Svolto', '', 'Buone', ''],
    ])
    expect(style).toBe('coach2027')
    expect(fixRows).toEqual([4])
    const s4 = sessions.find((x) => x.sheetRow === 4)!
    expect(formatFeedbackRow(s4, style)).toEqual(['Svolto', '4\'58"', 'Buone', 'RPE 3/10 · Tutto ok'])
    // anche leggendo solo fino alla colonna H il foglio resta riconosciuto
    expect(parseProgramSheet('Programma 2027', [['A'], header.slice(0, 8)]).style).toBe('coach2027')
  })

  it('colore della scritta di «Allenamento svolto»', () => {
    expect(doneColorOf({ status: 'done' })).toBe('green')
    expect(doneColorOf({ status: 'partial' })).toBe('orange')
    expect(doneColorOf({ status: 'skipped' })).toBeNull()
    expect(doneColorOf({ status: 'planned' })).toBeNull()
  })

  it('niente doppioni dopo un riavvio: le sedute del foglio restano una sola, e il feedback dato a una copia si salva', () => {
    const rows = [['Amici Emilio'], ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach', 'Q previsti km'],
      [46388, 'Riposo'], [46389, '10 km scarico'], [46390, '4 km fondo + 10 km variati']]
    const first = parseProgramSheet('Programma 2027', rows).sessions
    // copia salvata sul dispositivo e riletta: prima della correzione la riga del foglio andava persa
    const cached = parseDb({ ...newDb(newAthlete('Emilio')), sessions: first }).sessions
    expect(cached.map((x) => x.sheetRow)).toEqual([4, 5])
    // copie senza riga (come nelle versioni precedenti), una con feedback
    const old = first.map(({ sheetRow: _r, sheetName: _n, ...x }) => x as typeof x & { sheetRow?: number })
    old[0] = { ...old[0], status: 'done', feedback: { feel: 'good', loggedAt: '' }, logUpdatedAt: '2027-01-02T10:00:00Z' }
    const mine = { ...old[1], id: 's-mia', title: 'Corsa extra' }
    const { sessions, rescueRows } = mergeSheetSessions([...first, ...old, mine], parseProgramSheet('Programma 2027', rows).sessions, new Set())
    expect(sessions.map((x) => x.title)).toEqual(['10 km scarico', '4 km fondo + 10 km variati', 'Corsa extra'])
    expect(sessions[0]).toMatchObject({ status: 'done', sheetRow: 4 })
    expect(rescueRows).toEqual([4])
    // riga svuotata nel foglio da qualcuno: vince il foglio
    const cleared = mergeSheetSessions([{ ...first[0], status: 'done', feedback: { loggedAt: '' } }], parseProgramSheet('Programma 2027', rows).sessions, new Set())
    expect(cleared.sessions[0].status).toBe('planned')
    expect(cleared.rescueRows).toEqual([])
  })
  it('le schede scelte dall’atleta (non stanno nel foglio) restano dopo la rilettura', () => {
    const rows = [['Amici Emilio'], ['Data', 'Allenamento previsto', 'Allenamento svolto', 'Passi al km', 'Sensazioni generali', 'Note per il coach', 'Q previsti km'],
      [46388, 'Potenziamento palestra']]
    const first = parseProgramSheet('Programma 2027', rows).sessions
    const chosen = [{ ...first[0], chosenSlots: [1, 2, 4] as SheetSlot[] }]
    expect(mergeSheetSessions(chosen, parseProgramSheet('Programma 2027', rows).sessions, new Set()).sessions[0].chosenSlots).toEqual([1, 2, 4])
    expect(mergeSheetSessions(first, parseProgramSheet('Programma 2027', rows).sessions, new Set()).sessions[0].chosenSlots).toBeUndefined()
  })
})
