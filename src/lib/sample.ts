import type { Discipline, SessionStatus, TrainingPlanDatabase, WorkoutBlock, WorkoutFeedback, WorkoutSession } from '../types'
import { addDays, todayISO, weekStart } from './dates'
import { newAthlete, newDb } from './db'

const b = (phase: WorkoutBlock['phase'], title: string, extra: Partial<WorkoutBlock> = {}): WorkoutBlock => ({
  id: `b-${Math.random().toString(36).slice(2, 9)}`,
  phase,
  title,
  ...extra,
})

interface Tpl {
  day: number
  title: string
  discipline: Discipline
  notes?: string
  blocks: WorkoutBlock[]
  log?: Partial<WorkoutFeedback>
  comments?: { by: 'coach' | 'athlete'; text: string }[]
}

const weekTemplatePro = (): Tpl[] => [
  {
    day: 1,
    title: 'Forza Massima & Trap Bar (Individual Athlete)',
    discipline: 'strength',
    notes: 'Focus su spinta massimale e stabilità ginocchio/anca.',
    blocks: [
      b('warmup', 'Y-T-W Scapolari alla panca', { sets: '2', reps: '8 per posizione', rest: "45''" }),
      b('main', 'Trap Bar Deadlift (Stacco)', { sets: '4', reps: '5', load: 'Trap Bar con 75 kg', rest: "2'", equipment: 'Trap Bar' }),
      b('main', 'Distensioni panca piana con manubri', { sets: '4', reps: '8', load: 'Manubri da 24 kg', rest: "90''", equipment: 'Manubri' }),
      b('main', 'Landmine Press mono-braccio', { sets: '3', reps: '8+8', load: 'Bilanciere con 20 kg', rest: "60''", equipment: 'Landmine' }),
      b('cooldown', 'Stretching & mobilità anche 90-90', { duration: "10'" }),
    ],
    log: { durationMin: 65, rpe: 8, feel: 'good', comment: 'Trap bar solida a 75kg, manubri da 24kg completati senza aiuti.' },
  },
  {
    day: 3,
    title: 'Potenza Rotazionale & Balzi reattivi',
    discipline: 'power_plyo',
    notes: 'Velocità esecutiva e trasferimento per il servizio.',
    blocks: [
      b('warmup', 'Dislocazioni spalle con bastone', { sets: '2', reps: '10', rest: "30''" }),
      b('main', 'Lanci palla medica rotazionali', { sets: '4', reps: '6+6', load: 'Palla medica 4 kg', rest: "75''", equipment: 'Palla medica' }),
      b('main', 'Push Press esplosivo con manubri', { sets: '4', reps: '5', load: 'Manubri da 16 kg', rest: "90''", equipment: 'Manubri' }),
      b('main', 'Balzi laterali con arresto (Skater Jumps)', { sets: '3', reps: '6+6', rest: "60''" }),
      b('cooldown', 'Sleeper stretch spalla', { duration: "8'" }),
    ],
    log: { durationMin: 55, rpe: 7, feel: 'great', comment: 'Grande feeling sui balzi e spinta spalla fluida.' },
  },
  {
    day: 4,
    title: 'Condizionamento & Intervalli SkiErg',
    discipline: 'tennis_conditioning',
    notes: 'Resistenza anaerobica a navetta.',
    blocks: [
      b('warmup', 'BikeErg riscaldamento', { duration: "8'" }),
      b('main', 'SkiErg: ripetute di potenza', { sets: '5', reps: '250 m', load: 'Passo < 1:52 /500 m', rest: "60''", equipment: 'SkiErg' }),
      b('main', 'Circuito Interval Tennis (20" ON / 20" OFF)', { sets: '3 giri', reps: '6 stazioni', rest: "2'" }),
      b('cooldown', 'Foam roller & decompressione', { duration: "8'" }),
    ],
    log: { durationMin: 50, rpe: 8, feel: 'tired', comment: 'Intervalli tirati al massimo.' },
  },
  {
    day: 5,
    title: 'Mobilità & Prevenzione Cuffia Rotatori',
    discipline: 'mobility_prehab',
    notes: 'Prevenzione sovraccarichi tornei e spalla dominante.',
    blocks: [
      b('main', 'Extrarotatori con elastico (Cuffia rotatori)', { sets: '3', reps: '15+15', load: 'Elastico verde', rest: "30''", equipment: 'Elastici' }),
      b('main', 'Intrarotatori con elastico', { sets: '2', reps: '12+12', load: 'Elastico leggero', rest: "30''", equipment: 'Elastici' }),
      b('main', 'Plank laterale con abduzione gamba', { sets: '3', reps: '30 sec per lato', rest: "30''" }),
      b('cooldown', 'Foam roller & allungamento dorsali', { duration: "10'" }),
    ],
    log: { durationMin: 40, rpe: 3, feel: 'great', comment: 'Spalla perfettamente sciolta.' },
  },
  {
    day: 6,
    title: 'Seduta Campo & Footwork ATP',
    discipline: 'agility_footwork',
    notes: 'Cambio di superficie e frenate secche.',
    blocks: [
      b('main', 'Navette 5-10-5 m con frenata decisa', { sets: '5', reps: '1 navetta', rest: "60''" }),
      b('main', 'Split-step reattivo + scatto a segnale', { sets: '8', reps: '1 scatto', rest: "45''" }),
    ],
    log: { durationMin: 45, rpe: 7, feel: 'good' },
  },
]

const toSession = (t: Tpl, date: string, status: SessionStatus): WorkoutSession => {
  const stamp = `${date}T08:00:00.000Z`
  return {
    id: `demo-${date}-${t.day}`,
    date,
    title: t.title,
    discipline: t.discipline,
    blocks: t.blocks.map((x, i) => ({ ...x, id: `b-${date}-${t.day}-${i}` })),
    coachNotes: t.notes ?? '',
    createdBy: 'coach',
    planUpdatedAt: stamp,
    status,
    feedback: status === 'planned' ? null : { loggedAt: stamp, ...(t.log ?? {}) },
    logUpdatedAt: stamp,
    updatedAt: stamp,
    ...(t.comments ? { comments: t.comments.map((c, i) => ({ id: `c-${date}-${t.day}-${i}`, by: c.by, text: c.text, at: `${date}T${String(10 + i).padStart(2, '0')}:00:00.000Z` })) } : {}),
  }
}

/** Atleta di esempio 1: corsa + Hyrox + potenziamento (ispirato a un programma reale di corsa su strada). */
const weekTemplateRunner = (): Tpl[] => [
  {
    day: 1,
    title: 'Ripetute 6×1000',
    discipline: 'run_quality',
    notes: 'Parti controllato: le ultime due ripetute sono le più veloci.',
    blocks: [
      b('warmup', 'Fondo lento', { distance: '4 km', pace: "5'15\" /km" }),
      b('main', 'Ripetute 1000 m', { sets: '6', distance: '1000 m', pace: "3'45\" /km", rest: "2'" }),
      b('cooldown', 'Scarico', { distance: '2 km', pace: "5'30\" /km" }),
    ],
    log: {
      durationMin: 68, distanceKm: 13.4, avgPace: '4:48', rpe: 8, feel: 'good', elevGain: 42, avgHr: 163, maxHr: 187, cadence: 176,
      laps: [{ d: 4000, t: 1290, hr: 148 }, ...[226, 224, 223, 221, 222, 218].map((t) => ({ d: 1000, t, hr: 178 })), { d: 2000, t: 640, hr: 150 }],
      comment: 'Gambe buone, un po’ di vento nelle prime due.',
    },
    comments: [{ by: 'coach', text: 'Ottima gestione: le ultime due sono le più veloci, come previsto.' }, { by: 'athlete', text: 'Grazie! Giovedì faccio scarico vero.' }],
  },
  {
    day: 2,
    title: 'Potenziamento A',
    discipline: 'strength',
    notes: 'Superset trazioni + piegamenti, poi stacco. Carichi in controllo.',
    blocks: [
      b('warmup', 'Mobilità anche e caviglie', { duration: "8'" }),
      b('main', 'Drop jump', { sets: '3', reps: '10', rest: "90''" }),
      b('main', 'Pull up presa prona', { sets: '4', reps: '6-8', rest: "75''", supersetId: 'ss-a' }),
      b('main', 'Push up', { sets: '4', reps: 'Max', rest: "75''", supersetId: 'ss-a' }),
      b('main', 'Stacco da terra', { sets: '4', reps: '6-8', load: 'Bilanciere 90 kg', rest: "2'", equipment: 'Bilanciere' }),
      b('main', 'Russian twist', { sets: '3', reps: '30', rest: "45''" }),
    ],
    log: { durationMin: 55, rpe: 7, feel: 'good', comment: 'Trazioni 8-8-7-6, stacco pulito.' },
  },
  {
    day: 3,
    title: 'Hyrox: stazioni e corsa',
    discipline: 'hyrox',
    notes: 'Seduta più pesante della settimana: gestisci la corsa tra le stazioni.',
    blocks: [
      b('warmup', 'BikeErg + attivazione', { duration: "10'" }),
      b('main', 'Giro Hyrox', { sets: '4', notes: '1 km corsa + SkiErg 500 m + 20 wall ball + 100 m farmer carry', rest: "2'" }),
      b('cooldown', 'Defaticamento', { duration: "6'" }),
    ],
    log: { durationMin: 62, rpe: 8, feel: 'tired', comment: 'Wall ball pesanti nell’ultimo giro, il resto sotto controllo.' },
  },
  {
    day: 4,
    title: 'Scarico 8 km',
    discipline: 'run_long',
    notes: 'Corri piano: conta il tempo sulle gambe, non il passo.',
    blocks: [b('main', 'Corsa di scarico', { distance: '8 km', pace: "5'20\" /km", zone: 'Z1-Z2' })],
    log: { durationMin: 43, distanceKm: 8.1, avgPace: '5:19', rpe: 3, feel: 'good', comment: 'Tutto ok, cadenza attorno a 168.' },
  },
  {
    day: 5,
    title: 'Potenziamento B',
    discipline: 'strength',
    blocks: [
      b('main', 'Squat jump', { sets: '3', reps: '10', rest: "90''" }),
      b('main', 'Rematore con bilancere', { sets: '4', reps: '6-8', rest: "75''", supersetId: 'ss-b' }),
      b('main', 'Dip alle parallele', { sets: '4', reps: 'Max', rest: "75''", supersetId: 'ss-b' }),
      b('main', 'Toes to bar', { sets: '3', reps: '30', rest: "45''" }),
    ],
    log: { durationMin: 50, rpe: 7, feel: 'ok', comment: 'Un po’ di stanchezza dai giorni prima.' },
  },
  {
    day: 6,
    title: 'Lungo progressivo 16 km',
    discipline: 'run_long',
    notes: 'Parti a 4\'30" e scendi di 15" a ogni blocco (8 + 5 + 3 km).',
    blocks: [
      b('main', 'Blocco 1', { distance: '8 km', pace: "4'30\" /km" }),
      b('main', 'Blocco 2', { distance: '5 km', pace: "4'15\" /km" }),
      b('main', 'Blocco 3', { distance: '3 km', pace: "4'00\" /km" }),
    ],
    log: { durationMin: 69, distanceKm: 16.2, avgPace: '4:16', rpe: 7, feel: 'great', elevGain: 60, avgHr: 171, maxHr: 190, cadence: 178, pain: [{ zone: 'Flessore', level: 2 }], comment: "Blocchi 4'26\" - 4'13\" - 3'56\". Bel lavoro, finale forte, solo un po’ di fastidio al flessore." },
  },
  {
    day: 7,
    title: 'Scarico 10 km',
    discipline: 'run_long',
    blocks: [b('main', 'Corsa facile', { distance: '10 km', pace: "5'30\" /km", zone: 'Z1-Z2' })],
    log: { durationMin: 55, distanceKm: 10.1, avgPace: '5:27', rpe: 3, feel: 'good', comment: 'Recupero attivo dopo il lungo.' },
  },
]

/** Atleta di esempio 3: triathlon amatoriale (bici, corsa, forza e mobilità). */
const weekTemplateTri = (): Tpl[] => [
  {
    day: 1,
    title: 'Forza full body',
    discipline: 'strength',
    blocks: [
      b('warmup', 'Mobilità e attivazione glutei', { duration: "8'" }),
      b('main', 'Squat con bilanciere', { sets: '4', reps: '8', load: 'Bilanciere 50 kg', rest: "2'", equipment: 'Bilanciere' }),
      b('main', 'Hip thrust', { sets: '3', reps: '10', load: 'Bilanciere 60 kg', rest: "90''", supersetId: 'ss-t1' }),
      b('main', 'Plank', { sets: '3', duration: "45''", rest: "90''", supersetId: 'ss-t1' }),
      b('cooldown', 'Stretching gambe', { duration: "8'" }),
    ],
    log: { durationMin: 55, rpe: 7, feel: 'good', comment: 'Squat a 50 kg senza problemi.' },
  },
  {
    day: 2,
    title: 'Bici Z2',
    discipline: 'ergo',
    notes: 'Cadenza 85-95 rpm, sempre in conversazione.',
    blocks: [b('main', 'Bici a ritmo costante', { duration: "60'", zone: 'Z2', notes: 'Cadenza 85-95 rpm' })],
    log: { durationMin: 60, distanceKm: 28, rpe: 4, feel: 'good', avgHr: 138, pain: [{ zone: 'Schiena', level: 3 }], comment: 'Pedalata fluida, battiti stabili. Un po’ di schiena dopo 50 minuti.' },
  },
  {
    day: 3,
    title: 'Corsa facile + allunghi',
    discipline: 'run_long',
    blocks: [
      b('main', 'Corsa facile', { distance: '7 km', pace: "6'00\" /km", zone: 'Z2' }),
      b('main', 'Allunghi', { sets: '6', distance: '100 m', rest: "walk 60''" }),
    ],
    log: { durationMin: 46, distanceKm: 7.3, avgPace: '6:05', rpe: 4, feel: 'ok', comment: 'Gambe un po’ pesanti dopo la bici.' },
  },
  {
    day: 4,
    title: 'Mobilità & prevenzione',
    discipline: 'mobility_prehab',
    blocks: [
      b('main', 'Mobilità anche e caviglie', { duration: "15'" }),
      b('main', 'Core stability', { sets: '3', reps: '12', rest: "45''" }),
      b('main', 'Stretching catena posteriore', { duration: "10'" }),
    ],
    log: { durationMin: 40, rpe: 3, feel: 'good', comment: 'Mi serve per la schiena dopo la bici.' },
  },
  {
    day: 5,
    title: 'Forza & core',
    discipline: 'strength',
    blocks: [
      b('main', 'Stacco rumeno', { sets: '4', reps: '8', load: 'Bilanciere 45 kg', rest: "2'", equipment: 'Bilanciere' }),
      b('main', 'Affondi camminati', { sets: '3', reps: '12+12', load: 'Manubri da 8 kg', rest: "75''", equipment: 'Manubri' }),
      b('main', 'Dead bug', { sets: '3', reps: '10+10', rest: "45''" }),
    ],
    log: { durationMin: 50, rpe: 7, feel: 'tired', comment: 'Un po’ affaticata, ho ridotto il carico.' },
  },
  {
    day: 6,
    title: 'Lungo in bici',
    discipline: 'ergo',
    notes: 'Mangia e bevi ogni 20 minuti.',
    blocks: [b('main', 'Bici lunga', { duration: "2h", zone: 'Z2' })],
    log: { durationMin: 125, distanceKm: 58, rpe: 5, feel: 'great', comment: 'Bellissimo giro, ho mangiato bene.' },
  },
  {
    day: 7,
    title: 'Corsa di scarico',
    discipline: 'run_long',
    blocks: [b('main', 'Corsa facile', { distance: '6 km', pace: "6'10\" /km", zone: 'Z1-Z2' })],
    log: { durationMin: 37, distanceKm: 6.1, avgPace: '6:09', rpe: 3, feel: 'good' },
  },
]

/** Piani di esempio (3 atleti individuali) ancorati alla settimana corrente: settimana scorsa completata, questa in corso, la prossima pianificata. */
const DEMOS = {
  1: { name: 'Emilio (Corsa & Hyrox)', focus: 'Mezza maratona · Hyrox · Potenziamento', tpl: weekTemplateRunner, skipDay: 5 },
  2: { name: 'Marco Rossi (Tennis ATP)', focus: 'ATP Tour · Potenza & Prevenzione', tpl: weekTemplatePro, skipDay: 5 },
  3: { name: 'Giulia Bianchi (Triathlon)', focus: 'Triathlon sprint · Forza & Mobilità', tpl: weekTemplateTri, skipDay: 5 },
} as const

export const sampleDb = (variant: 1 | 2 | 3 = 1): TrainingPlanDatabase => {
  const d = DEMOS[variant]
  const athlete = newAthlete(d.name, d.focus, null, 'Coach FIT', 'individual', [], '')
  athlete.id = `demo-athlete-${variant}`
  athlete.updatedAt = '2000-01-01T00:00:00.000Z'
  const db = newDb(athlete, 'demo')
  db.meta.dbId = `demo-db-${variant}`
  const today = todayISO()
  const mon = weekStart(today)
  const sessions: WorkoutSession[] = []
  for (let w = -1; w <= 1; w++) {
    for (const t of d.tpl()) {
      const date = addDays(mon, w * 7 + t.day - 1)
      const status: SessionStatus = date < today ? (t.day === 3 && w === 0 ? 'partial' : 'done') : 'planned'
      if (date < today && t.day === d.skipDay) {
        sessions.push(toSession(t, date, 'skipped'))
        continue
      }
      sessions.push(toSession(t, date, status))
    }
  }
  if (variant === 1) sessions.push(...demoRaces(addDays(mon, 0)))
  db.sessions = sessions
  return db
}

/** Gare di esempio di Emilio: due già corse (con primato sui 10 km), una in programma tra tre settimane. */
const demoRaces = (mon: string): WorkoutSession[] => {
  const mk = (id: string, date: string, title: string, km: number, goalSec: number | undefined, timeSec: number | undefined, comment?: string): WorkoutSession => {
    const stamp = `${date}T08:00:00.000Z`
    return {
      id: `demo-race-${id}`, date, title, discipline: 'other', blocks: [], coachNotes: '', createdBy: 'coach', planUpdatedAt: stamp,
      race: { distanceKm: km, ...(goalSec ? { goalSec } : {}) },
      status: timeSec ? 'done' : 'planned',
      feedback: timeSec ? { loggedAt: stamp, timeSec, durationMin: Math.round(timeSec / 60), distanceKm: km, avgPace: `${Math.floor(timeSec / km / 60)}:${String(Math.round(timeSec / km) % 60).padStart(2, '0')}`, rpe: 9, feel: 'good', comment } : null,
      logUpdatedAt: stamp, updatedAt: stamp,
    }
  }
  return [
    mk('a', addDays(mon, -49), 'Corsa dei Borghi', 10, 2460, 2423, 'Partenza controllata, bel finale.'),
    mk('b', addDays(mon, -20), '10 km di Città', 10, 2400, 2378, 'Primato personale, gambe leggere.'),
    mk('c', addDays(mon, 19), 'Mezza Maratona', 21.0975, 5280, undefined),
  ]
}
