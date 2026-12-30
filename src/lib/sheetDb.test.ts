import { describe, expect, it } from 'vitest'
import { formatFeedbackRow, parseCellDate, parseGymSheet, parseProgramSheet, serialToIso } from './sheetDb'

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

  it('formatta correttamente il feedback per le colonne C, D, E, F', () => {
    const row = formatFeedbackRow({
      id: 'sheet-4',
      date: '2027-01-10',
      title: '10 km',
      discipline: 'fondo_lento',
      blocks: [],
      coachNotes: '',
      createdBy: 'coach',
      planUpdatedAt: '',
      status: 'done',
      feedback: { distanceKm: 10.2, durationMin: 45, avgPace: '4:25 /km', rpe: 7, feel: 'good', comment: 'Gambe leggere', loggedAt: '' },
      logUpdatedAt: '',
      updatedAt: '',
    })
    expect(row).toEqual(["10.2 km · 45'", '4:25 /km', 'Bene · RPE 7/10', 'Gambe leggere'])
  })
})
