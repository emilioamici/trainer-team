import type {
  Split,
  AthleteProfile, CoachRegistry, DbMeta, RegistryEntry, ScheduleSlot, SessionStatus, TargetKind, TrainingPlanDatabase,
  Discipline, SportId, UserRole, RunTarget, SheetSlot, StrengthSheet, WorkoutBlock, WorkoutFeedback, WorkoutSession, AthleteMascotId, WorkoutTemplate, Measurement } from '../types'
import { CUSTOM_METRIC, isIsoDate, MAX_MEASUREMENTS, METRICS } from './measurements'
import { parseMascot, parseSport } from './mascots'
import { T } from '../i18n'
import { uid } from './ids'
import { nowISO } from './dates'

export const SCHEMA_VERSION = 1
export const REGISTRY_VERSION = 1

const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d)
const opt = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export const PHASES_LIST = ['warmup', 'main', 'cooldown'] as const
export const DISCIPLINES_LIST = ['fondo_lento', 'fondo_veloce', 'fondo_progressivo', 'corsa_intervalli', 'potenziamento', 'gara'] as const
/** Le vecchie discipline (file già salvati, import) si traducono nelle cinque attuali. */
const LEGACY_DISCIPLINE: Record<string, Discipline> = { run_long: 'fondo_lento', run_quality: 'corsa_intervalli' }
export const parseDiscipline = (v: unknown, fallback: Discipline = 'potenziamento'): Discipline =>
  (DISCIPLINES_LIST as readonly string[]).includes(v as string) ? (v as Discipline) : typeof v === 'string' ? (LEGACY_DISCIPLINE[v] ?? (v === 'ergo' || v === 'recovery' ? 'fondo_lento' : fallback)) : fallback
const STATUSES: SessionStatus[] = ['planned', 'done', 'partial', 'skipped']
const FEELS = ['great', 'good', 'ok', 'tired', 'bad']

// ---------- creazione ----------
export const newAthlete = (
  name: string,
  focus = '',
  email: string | null = null,
  coachName: string | null = null,
  targetKind: TargetKind = 'individual',
  members: string[] = [],
  schedule = '',
  color?: string,
  icon?: string,
  scheduleSlots?: ScheduleSlot[],
  mascot?: AthleteMascotId,
  sport?: SportId
): AthleteProfile => ({
  id: uid('a-'),
  name,
  focus,
  email,
  athleteCanEdit: false,
  coachName,
  updatedAt: nowISO(),
  targetKind,
  members: members.length ? members : undefined,
  schedule: schedule.trim() || undefined,
  color: color?.trim() || undefined,
  icon: icon?.trim() || undefined,
  scheduleSlots: scheduleSlots && scheduleSlots.length ? scheduleSlots : undefined,
  mascot: parseMascot(mascot),
  sport: parseSport(sport),
})

export const newDb = (athlete: AthleteProfile, by = ''): TrainingPlanDatabase => {
  const now = nowISO()
  return {
    schemaVersion: SCHEMA_VERSION,
    meta: { dbId: uid('db-'), createdAt: now, updatedAt: now, updatedBy: by, revision: 0 },
    athlete,
    sessions: [],
    deleted: {},
  }
}

/**
 * Copia vuota di un piano che esiste già altrove (altro dispositivo, file su Drive): datata al 2000, così nel merge
 * vince sempre il contenuto remoto e non lo si sovrascrive con un profilo vuoto (colore, icona, orari, allievi…).
 */
export const EPOCH = '2000-01-01T00:00:00.000Z'
export const placeholderDb = (athlete: AthleteProfile, by = ''): TrainingPlanDatabase => {
  const db = newDb({ ...athlete, updatedAt: EPOCH }, by)
  return { ...db, meta: { ...db.meta, createdAt: EPOCH, updatedAt: EPOCH } }
}

// ---------- normalizzazione ----------
export const parseBlock = (raw: unknown): WorkoutBlock | null => {
  if (!isObj(raw)) return null
  const phase = (PHASES_LIST as readonly string[]).includes(raw.phase as string) ? (raw.phase as WorkoutBlock['phase']) : 'main'
  return {
    id: str(raw.id) || uid('b-'),
    phase,
    title: str(raw.title),
    sets: opt(raw.sets), reps: opt(raw.reps), distance: opt(raw.distance), duration: opt(raw.duration),
    pace: opt(raw.pace), zone: opt(raw.zone), load: opt(raw.load), rest: opt(raw.rest), notes: opt(raw.notes),
    equipment: opt(raw.equipment), supersetId: opt(raw.supersetId),
    ...sheetPos(raw),
  }
}

/** Posizione dell'esercizio nel foglio palestra del coach (solo se valida). */
const sheetPos = (raw: Record<string, unknown>): Pick<WorkoutBlock, 'sheetRow' | 'weekCol' | 'weeks' | 'loads'> => {
  const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : undefined)
  const sheetRow = int(raw.sheetRow, 10000)
  if (!sheetRow) return {}
  const weekCol = int(raw.weekCol, 200), weeks = int(raw.weeks, 60)
  const loads = Array.isArray(raw.loads) ? raw.loads.slice(0, 60).map((x) => (typeof x === 'string' ? x.slice(0, 40) : '')) : undefined
  return { sheetRow, ...(weekCol !== undefined && weeks ? { weekCol, weeks, ...(loads ? { loads } : {}) } : {}) }
}

/** Una misurazione letta da un file: data valida, valore numerico, misura nota o personalizzata con nome; altrimenti si scarta. */
export const parseMeasurement = (raw: unknown): Measurement | null => {
  if (!isObj(raw) || !str(raw.id) || !isIsoDate(raw.date)) return null
  const value = num(raw.value)
  if (value === undefined || !Number.isFinite(value) || Math.abs(value) > 1e6) return null
  const metric = str(raw.metric).trim().slice(0, 30)
  const label = str(raw.label).trim().slice(0, 40), unit = str(raw.unit).trim().slice(0, 12)
  const preset = METRICS.some((x) => x.id === metric)
  if (!preset && metric !== CUSTOM_METRIC) return null
  if (metric === CUSTOM_METRIC && !label) return null
  const note = str(raw.note).trim().slice(0, 200)
  return {
    id: str(raw.id), date: raw.date, metric, value,
    ...(metric === CUSTOM_METRIC ? { label, ...(unit ? { unit } : {}) } : {}),
    ...(note ? { note } : {}), updatedAt: str(raw.updatedAt) || nowISO(),
  }
}
/** Tiene al massimo MAX_MEASUREMENTS misurazioni (le più recenti). */
const capMeasurements = (ms: Measurement[]): Measurement[] => (ms.length > MAX_MEASUREMENTS ? [...ms].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_MEASUREMENTS) : ms)

const parseSplits = (raw: unknown): Split[] | undefined => {
  if (!Array.isArray(raw)) return undefined
  const out = raw.slice(0, 100).filter(isObj).map((r) => ({ distanceM: num(r.distanceM), sec: num(r.sec), pace: opt(r.pace) })).filter((x) => x.distanceM !== undefined || x.sec !== undefined)
  return out.length ? out : undefined
}

const parsePhases = (raw: unknown): WorkoutFeedback['phases'] => {
  if (!isObj(raw)) return undefined
  const out: NonNullable<WorkoutFeedback['phases']> = {}
  for (const ph of ['warmup', 'main', 'cooldown'] as const) {
    const r = raw[ph]
    if (!isObj(r)) continue
    const x = { distanceKm: num(r.distanceKm), durationMin: num(r.durationMin), avgPace: opt(r.avgPace), ...(r.strava === true ? { strava: true } : {}), ...(parseSplits(r.splits) ? { splits: parseSplits(r.splits) } : {}) }
    if (x.distanceKm !== undefined || x.durationMin !== undefined || x.avgPace) out[ph] = x
  }
  return Object.keys(out).length ? out : undefined
}

export const parseFeedback = (raw: unknown): WorkoutFeedback | null => {
  if (!isObj(raw)) return null
  const rpe = num(raw.rpe)
  return {
    phases: parsePhases(raw.phases),
    ...(raw.strava === true ? { strava: true } : {}),
    ...(parseSlots(raw.sheetSlots ?? raw.sheet) ? { sheetSlots: parseSlots(raw.sheetSlots ?? raw.sheet) } : {}),
    ...(parseSplits(raw.splits) ? { splits: parseSplits(raw.splits) } : {}),
    durationMin: num(raw.durationMin), distanceKm: num(raw.distanceKm), avgPace: opt(raw.avgPace),
    rpe: rpe === undefined ? undefined : Math.min(10, Math.max(1, Math.round(rpe))),
    feel: FEELS.includes(raw.feel as string) ? (raw.feel as WorkoutFeedback['feel']) : undefined,
    comment: opt(raw.comment),
    loggedAt: str(raw.loggedAt) || nowISO(),
  }
}

export const parseTarget = (raw: unknown): RunTarget | undefined => {
  if (!isObj(raw)) return undefined
  const tr = (v: unknown) => opt(v)?.trim() || undefined
  const distance = tr(raw.distance), duration = tr(raw.duration), pace = tr(raw.pace)
  return distance || duration || pace ? { ...(distance ? { distance } : {}), ...(duration ? { duration } : {}), ...(pace ? { pace } : {}) } : undefined
}
export const SHEET_SLOTS: SheetSlot[] = [1, 2, 3, 4, 5]
export const parseSlot = (v: unknown): SheetSlot | undefined => (SHEET_SLOTS.find((n) => n === v))
/** Una o più schede (1-5): accetta anche il vecchio formato con un solo numero. In ordine, senza doppioni; undefined se nessuna. */
export const parseSlots = (v: unknown): SheetSlot[] | undefined => {
  const list = (Array.isArray(v) ? v : [v]).map(parseSlot).filter((x): x is SheetSlot => !!x)
  const out = SHEET_SLOTS.filter((n) => list.includes(n))
  return out.length ? out : undefined
}

export const parseSheet = (raw: unknown): StrengthSheet | null => {
  if (!isObj(raw)) return null
  const slot = parseSlot(raw.slot)
  if (!slot) return null
  const blocks = Array.isArray(raw.blocks) ? raw.blocks.slice(0, MAX_TEMPLATE_BLOCKS).map(parseBlock).filter((b): b is WorkoutBlock => !!b) : []
  return { id: `sheet-${slot}`, slot, name: str(raw.name).trim().slice(0, 80) || `Scheda ${slot}`, notes: str(raw.notes), blocks, updatedAt: str(raw.updatedAt) || nowISO() }
}

export const parseSession = (raw: unknown): WorkoutSession | null => {
  if (!isObj(raw) || !/^\d{4}-\d{2}-\d{2}$/.test(str(raw.date))) return null
  const base = str(raw.updatedAt) || nowISO()
  const blocks = Array.isArray(raw.blocks) ? raw.blocks.map(parseBlock).filter((b): b is WorkoutBlock => !!b) : []
  const attendance = Array.isArray(raw.attendance) ? raw.attendance.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : undefined
  const target = parseTarget(raw.target)
  const sheetSlots = parseSlots(raw.sheetSlots ?? raw.sheet) // «sheet»: un solo numero, prima della 2.0.111
  const chosenSlots = parseSlots(raw.chosenSlots ?? raw.chosenSheet)
  return {
    id: str(raw.id) || uid('s-'),
    date: str(raw.date),
    title: str(raw.title, 'Allenamento'),
    discipline: parseDiscipline(raw.discipline),
    blocks,
    ...(target ? { target } : {}),
    ...(sheetSlots ? { sheetSlots } : {}),
    ...(chosenSlots ? { chosenSlots } : {}),
    coachNotes: str(raw.coachNotes),
    createdBy: raw.createdBy === 'athlete' ? 'athlete' : 'coach',
    planUpdatedAt: str(raw.planUpdatedAt) || base,
    status: STATUSES.includes(raw.status as SessionStatus) ? (raw.status as SessionStatus) : 'planned',
    feedback: parseFeedback(raw.feedback),
    logUpdatedAt: str(raw.logUpdatedAt) || base,
    updatedAt: base,
    ...(attendance && attendance.length > 0 ? { attendance } : {}),
    // riga del Google Sheet collegato: senza, dopo un riavvio l'app non riconosce più le sedute del foglio e le raddoppia
    ...(typeof raw.sheetRow === 'number' && Number.isInteger(raw.sheetRow) && raw.sheetRow > 0 ? { sheetRow: raw.sheetRow } : {}),
    ...(typeof raw.sheetName === 'string' && raw.sheetName ? { sheetName: raw.sheetName } : {}),
  }
}

const parseDeleted = (raw: unknown): Record<string, string> => {
  const out: Record<string, string> = {}
  if (isObj(raw)) for (const [k, v] of Object.entries(raw)) if (typeof v === 'string') out[k] = v
  return out
}

export const parseScheduleSlot = (raw: unknown): ScheduleSlot | null => {
  if (!isObj(raw)) return null
  const day = str(raw.day)
  if (!day) return null
  return {
    id: str(raw.id) || uid('slot-'),
    day,
    startTime: str(raw.startTime),
    endTime: str(raw.endTime),
  }
}

export const parseAthlete = (raw: unknown): AthleteProfile => {
  const r = isObj(raw) ? raw : {}
  const members = Array.isArray(r.members) ? r.members.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : undefined
  const rawSlots = Array.isArray(r.scheduleSlots)
    ? r.scheduleSlots.map(parseScheduleSlot).filter((s): s is ScheduleSlot => !!s)
    : undefined
  return {
    id: str(r.id) || uid('a-'),
    name: str(r.name, 'Atleta'),
    focus: str(r.focus),
    email: typeof r.email === 'string' && r.email ? r.email.toLowerCase() : null,
    athleteCanEdit: r.athleteCanEdit === true,
    ...(r.stravaEnabled === true ? { stravaEnabled: true } : {}),
    coachName: typeof r.coachName === 'string' && r.coachName ? r.coachName : null,
    updatedAt: str(r.updatedAt) || nowISO(),
    targetKind: r.targetKind === 'group' ? 'group' : 'individual',
    ...(members && members.length > 0 ? { members } : {}),
    schedule: opt(r.schedule),
    color: opt(r.color),
    icon: opt(r.icon),
    mascot: parseMascot(r.mascot),
    sport: parseSport(r.sport),
    ...(rawSlots && rawSlots.length > 0 ? { scheduleSlots: rawSlots } : {}),
  }
}

/** Legge un file JSON di Drive: valori mancanti → predefiniti; file più recenti dell'app → errore. */
export const parseDb = (raw: unknown): TrainingPlanDatabase => {
  if (!isObj(raw)) throw new Error(T('File non valido'))
  const v = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1
  if (v > SCHEMA_VERSION) throw new Error(T('Il file è stato creato da una versione più recente dell’app: aggiorna l’app.'))
  const m = isObj(raw.meta) ? raw.meta : {}
  const now = nowISO()
  const meta: DbMeta = {
    dbId: str(m.dbId) || uid('db-'), createdAt: str(m.createdAt) || now, updatedAt: str(m.updatedAt) || now,
    updatedBy: str(m.updatedBy), revision: num(m.revision) ?? 0,
  }
  const sessions = (Array.isArray(raw.sessions) ? raw.sessions : []).map(parseSession).filter((s): s is WorkoutSession => !!s)
  const measurements = (Array.isArray(raw.measurements) ? raw.measurements : []).map(parseMeasurement).filter((x): x is Measurement => !!x)
  const strengthSheets = (Array.isArray(raw.strengthSheets) ? raw.strengthSheets : []).map(parseSheet).filter((x): x is StrengthSheet => !!x)
  return { schemaVersion: SCHEMA_VERSION, meta, athlete: parseAthlete(raw.athlete), sessions, ...(measurements.length ? { measurements: capMeasurements(measurements) } : {}), ...(strengthSheets.length ? { strengthSheets } : {}), deleted: parseDeleted(raw.deleted) }
}

const rateOf = (v: unknown): number | undefined => { const n = num(v); return n !== undefined && n >= 0 && n <= 100000 ? Math.round(n * 100) / 100 : undefined }

export const parseRegistry = (raw: unknown): CoachRegistry => {
  const r = isObj(raw) ? raw : {}
  const athletes: RegistryEntry[] = (Array.isArray(r.athletes) ? r.athletes : []).flatMap((a): RegistryEntry[] => {
    if (!isObj(a) || !str(a.athleteId)) return []
    const members = Array.isArray(a.members) ? a.members.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : undefined
    const rawSlots = Array.isArray(a.scheduleSlots)
      ? a.scheduleSlots.map(parseScheduleSlot).filter((s): s is ScheduleSlot => !!s)
      : undefined
    return [{
      athleteId: str(a.athleteId), name: str(a.name, 'Atleta'), focus: str(a.focus),
      email: typeof a.email === 'string' && a.email ? a.email.toLowerCase() : null,
      fileId: typeof a.fileId === 'string' && a.fileId ? a.fileId : null,
      addedAt: str(a.addedAt) || nowISO(), invitedAt: typeof a.invitedAt === 'string' ? a.invitedAt : null,
      updatedAt: str(a.updatedAt) || nowISO(),
      targetKind: a.targetKind === 'group' ? 'group' : 'individual',
      ...(a.shareClosed === true ? { shareClosed: true } : {}),
      ...(members && members.length > 0 ? { members } : {}),
      schedule: opt(a.schedule),
      color: opt(a.color),
      icon: opt(a.icon),
      mascot: parseMascot(a.mascot),
      sport: parseSport(a.sport),
      ...(rateOf(a.rate) !== undefined ? { rate: rateOf(a.rate) } : {}),
      ...(rawSlots && rawSlots.length > 0 ? { scheduleSlots: rawSlots } : {}),
    }]
  })
  const templates = (Array.isArray(r.templates) ? r.templates : []).map(parseTemplate).filter((x): x is WorkoutTemplate => !!x).slice(0, MAX_TEMPLATES)
  return { schemaVersion: REGISTRY_VERSION, coachName: str(r.coachName), athletes, templates, deleted: parseDeleted(r.deleted), updatedAt: str(r.updatedAt) || nowISO() }
}

// ---------- unione (merge) ----------
const newerOrEqual = (a: string, b: string) => a >= b

export const mergeSession = (a: WorkoutSession, b: WorkoutSession): WorkoutSession => {
  const plan = newerOrEqual(a.planUpdatedAt, b.planUpdatedAt) ? a : b
  const log = newerOrEqual(a.logUpdatedAt, b.logUpdatedAt) ? a : b
  return {
    ...plan,
    status: log.status, feedback: log.feedback, logUpdatedAt: log.logUpdatedAt, chosenSlots: log.chosenSlots,
    attendance: newerOrEqual(a.planUpdatedAt, b.planUpdatedAt) ? (a.attendance ?? b.attendance) : (b.attendance ?? a.attendance),
    updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt,
  }
}

function mergeById<T extends { updatedAt: string }>(a: T[], b: T[], key: (x: T) => string, merge: (x: T, y: T) => T): T[] {
  const map = new Map<string, T>()
  for (const x of a) map.set(key(x), x)
  for (const y of b) {
    const x = map.get(key(y))
    map.set(key(y), x ? merge(x, y) : y)
  }
  return [...map.values()]
}

const mergeDeleted = (a: Record<string, string>, b: Record<string, string>) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) if (!out[k] || v > out[k]) out[k] = v
  return out
}

/** Unisce due copie dello stesso piano: per record, "vince il più recente"; le cancellazioni sono lapidi. Non cancella mai per assenza. */
export const mergeDb = (local: TrainingPlanDatabase, remote: TrainingPlanDatabase): TrainingPlanDatabase => {
  const deleted = mergeDeleted(local.deleted, remote.deleted)
  const sessions = mergeById(local.sessions, remote.sessions, (s) => s.id, mergeSession).filter((s) => !deleted[s.id] || s.updatedAt > deleted[s.id])
  for (const s of sessions) if (deleted[s.id] && s.updatedAt > deleted[s.id]) delete deleted[s.id]
  // misurazioni: unione per id (vince l'ultima modifica) e lapidi, come gli allenamenti: un client vecchio che riscrive il file senza il campo non le cancella
  const measurements = capMeasurements(
    mergeById(local.measurements ?? [], remote.measurements ?? [], (x) => x.id, (x, y) => (x.updatedAt >= y.updatedAt ? x : y)).filter((x) => !deleted[x.id] || x.updatedAt > deleted[x.id]),
  ).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  // schede di potenziamento: unione per id (= posto 1-5), vince l'ultima modifica; le lapidi valgono come sopra
  const strengthSheets = mergeById(local.strengthSheets ?? [], remote.strengthSheets ?? [], (x) => x.id, (x, y) => (x.updatedAt >= y.updatedAt ? x : y))
    .filter((x) => !deleted[x.id] || x.updatedAt > deleted[x.id])
    .sort((a, b) => a.slot - b.slot)
  for (const x of strengthSheets) if (deleted[x.id] && x.updatedAt > deleted[x.id]) delete deleted[x.id]
  const metaNew = local.meta.updatedAt >= remote.meta.updatedAt ? local.meta : remote.meta
  return {
    schemaVersion: SCHEMA_VERSION,
    meta: { ...metaNew, revision: Math.max(local.meta.revision, remote.meta.revision) },
    athlete: local.athlete.updatedAt >= remote.athlete.updatedAt ? local.athlete : remote.athlete,
    sessions: sessions.sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id)),
    ...(measurements.length ? { measurements } : {}),
    ...(strengthSheets.length ? { strengthSheets } : {}),
    deleted,
  }
}

export const mergeRegistry = (local: CoachRegistry, remote: CoachRegistry): CoachRegistry => {
  const deleted = mergeDeleted(local.deleted, remote.deleted)
  const athletes = mergeById(local.athletes, remote.athletes, (x) => x.athleteId, (x, y) => (x.updatedAt >= y.updatedAt ? x : y))
    .filter((x) => !deleted[x.athleteId] || x.updatedAt > deleted[x.athleteId])
  // unione per id (vince l'ultima modifica); le cancellazioni valgono per tutti i dispositivi tramite «lapidi»
  const templates = mergeById(local.templates ?? [], remote.templates ?? [], (x) => x.id, (x, y) => (x.updatedAt >= y.updatedAt ? x : y))
    .filter((x) => !deleted[x.id] || x.updatedAt > deleted[x.id])
    .slice(-MAX_TEMPLATES)
  return {
    schemaVersion: REGISTRY_VERSION,
    coachName: local.updatedAt >= remote.updatedAt ? local.coachName : remote.coachName,
    athletes, templates, deleted, updatedAt: local.updatedAt > remote.updatedAt ? local.updatedAt : remote.updatedAt,
  }
}

/** Due copie equivalenti (dopo il merge) → non serve inviare. */
export const sameContent = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// ---------- mutazioni pure Db → Db ----------
const touch = (db: TrainingPlanDatabase, by: string): TrainingPlanDatabase['meta'] => ({ ...db.meta, updatedAt: nowISO(), updatedBy: by, revision: db.meta.revision + 1 })

export const upsertSession = (db: TrainingPlanDatabase, s: WorkoutSession, by: string): TrainingPlanDatabase => {
  const now = nowISO()
  const next = { ...s, planUpdatedAt: now, updatedAt: now }
  const deleted = { ...db.deleted }
  delete deleted[s.id]
  const exists = db.sessions.some((x) => x.id === s.id)
  const sessions = exists ? db.sessions.map((x) => (x.id === s.id ? next : x)) : [...db.sessions, next]
  return { ...db, meta: touch(db, by), sessions, deleted }
}

export const removeSession = (db: TrainingPlanDatabase, id: string, by: string): TrainingPlanDatabase => ({
  ...db, meta: touch(db, by), sessions: db.sessions.filter((s) => s.id !== id), deleted: { ...db.deleted, [id]: nowISO() },
})

export const setLog = (db: TrainingPlanDatabase, id: string, status: SessionStatus, feedback: WorkoutFeedback | null, by: string): TrainingPlanDatabase => {
  const now = nowISO()
  return {
    ...db, meta: touch(db, by),
    sessions: db.sessions.map((s) => (s.id === id ? { ...s, status, feedback: feedback ? { ...feedback, loggedAt: now } : null, logUpdatedAt: now, updatedAt: now } : s)),
  }
}

/** L'atleta sceglie quali schede fare, anche più di una (parte «log»: non tocca il piano del coach). */
export const setChosenSlots = (db: TrainingPlanDatabase, id: string, slots: SheetSlot[] | undefined, by: string): TrainingPlanDatabase => {
  const now = nowISO()
  const chosenSlots = parseSlots(slots)
  return { ...db, meta: touch(db, by), sessions: db.sessions.map((s) => (s.id === id ? { ...s, chosenSlots, logUpdatedAt: now, updatedAt: now } : s)) }
}

/** Nuovo obiettivo (per ora solo «gara») nel giorno indicato. */
export const blankGoal = (date: string, createdBy: UserRole): WorkoutSession => ({ ...blankSession(date, createdBy), discipline: 'gara' })

// ---------- test e misurazioni ----------
export const newMeasurement = (input: { date: string; metric: string; value: number; label?: string; unit?: string; note?: string }): Measurement => ({
  id: uid('m-'), date: input.date, metric: input.metric, value: input.value,
  ...(input.metric === CUSTOM_METRIC ? { label: (input.label ?? '').trim().slice(0, 40), ...(input.unit?.trim() ? { unit: input.unit.trim().slice(0, 12) } : {}) } : {}),
  ...(input.note?.trim() ? { note: input.note.trim().slice(0, 200) } : {}), updatedAt: nowISO(),
})
export const upsertMeasurement = (db: TrainingPlanDatabase, m: Measurement, by: string): TrainingPlanDatabase => {
  const cur = db.measurements ?? []
  const next = { ...m, updatedAt: nowISO() }
  const deleted = { ...db.deleted }; delete deleted[m.id]
  return { ...db, meta: touch(db, by), measurements: capMeasurements(cur.some((x) => x.id === m.id) ? cur.map((x) => (x.id === m.id ? next : x)) : [...cur, next]), deleted }
}
export const removeMeasurement = (db: TrainingPlanDatabase, id: string, by: string): TrainingPlanDatabase => {
  const rest = (db.measurements ?? []).filter((x) => x.id !== id)
  const { measurements: _drop, ...others } = db
  void _drop
  return { ...others, ...(rest.length ? { measurements: rest } : {}), meta: touch(db, by), deleted: { ...db.deleted, [id]: nowISO() } }
}

export const updateAthlete = (db: TrainingPlanDatabase, patch: Partial<AthleteProfile>, by: string): TrainingPlanDatabase => ({
  ...db, meta: touch(db, by), athlete: { ...db.athlete, ...patch, updatedAt: nowISO() },
})

export const addSessions = (db: TrainingPlanDatabase, list: WorkoutSession[], by: string): TrainingPlanDatabase => {
  let out = db
  for (const s of list) out = upsertSession(out, s, by)
  return out
}

/** Importazione che sovrascrive: toglie gli allenamenti già presenti nelle date coperte dal file (così una reimportazione non li duplica), poi aggiunge i nuovi. */
export const replaceSessions = (db: TrainingPlanDatabase, list: WorkoutSession[], by: string): TrainingPlanDatabase => {
  const dates = new Set(list.map((s) => s.date))
  let out = db
  for (const s of db.sessions) if (dates.has(s.date)) out = removeSession(out, s.id, by)
  return addSessions(out, list, by)
}

export const blankSession = (date: string, createdBy: UserRole): WorkoutSession => {
  const now = nowISO()
  return {
    id: uid('s-'), date, title: '', discipline: 'potenziamento', blocks: [], coachNotes: '', createdBy,
    planUpdatedAt: now, status: 'planned', feedback: null, logUpdatedAt: now, updatedAt: now,
  }
}

export const duplicateSession = (s: WorkoutSession, date: string): WorkoutSession => {
  const now = nowISO()
  const ss = new Map<string, string>()
  const remap = (id?: string) => (id ? (ss.get(id) ?? (ss.set(id, uid('ss-')), ss.get(id)!)) : undefined)
  return {
    ...s, id: uid('s-'), date, status: 'planned', feedback: null, chosenSlots: undefined,
    blocks: s.blocks.map((b) => ({ ...b, id: uid('b-'), ...(b.supersetId ? { supersetId: remap(b.supersetId) } : {}) })), planUpdatedAt: now, logUpdatedAt: now, updatedAt: now,
  }
}

// ---------- registro del coach ----------
export const upsertEntry = (r: CoachRegistry, e: RegistryEntry): CoachRegistry => {
  const entry = { ...e, updatedAt: nowISO() }
  const deleted = { ...r.deleted }
  delete deleted[e.athleteId]
  const exists = r.athletes.some((x) => x.athleteId === e.athleteId)
  return { ...r, athletes: exists ? r.athletes.map((x) => (x.athleteId === e.athleteId ? entry : x)) : [...r.athletes, entry], deleted, updatedAt: nowISO() }
}
export const removeEntry = (r: CoachRegistry, id: string): CoachRegistry => ({
  ...r, athletes: r.athletes.filter((x) => x.athleteId !== id), deleted: { ...r.deleted, [id]: nowISO() }, updatedAt: nowISO(),
})
export const emptyRegistry = (): CoachRegistry => ({ schemaVersion: REGISTRY_VERSION, coachName: '', athletes: [], templates: [], deleted: {}, updatedAt: nowISO() })

// ---------- modelli di allenamento ----------
export const MAX_TEMPLATES = 100
const MAX_TEMPLATE_BLOCKS = 80

export const parseTemplate = (raw: unknown): WorkoutTemplate | null => {
  if (!isObj(raw) || !str(raw.id)) return null
  const name = str(raw.name).trim().slice(0, 80)
  if (!name) return null
  const blocks = Array.isArray(raw.blocks) ? raw.blocks.slice(0, MAX_TEMPLATE_BLOCKS).map(parseBlock).filter((b): b is WorkoutBlock => !!b) : []
  return {
    id: str(raw.id), name,
    discipline: parseDiscipline(raw.discipline),
    coachNotes: str(raw.coachNotes), blocks, updatedAt: str(raw.updatedAt) || nowISO(),
  }
}

/** Copia dei blocchi con id nuovi (e i superset rimappati), per inserirli in un altro allenamento senza collisioni. */
export const cloneBlocks = (blocks: WorkoutBlock[]): WorkoutBlock[] => {
  const ss = new Map<string, string>()
  const remap = (id: string) => { if (!ss.has(id)) ss.set(id, uid('ss-')); return ss.get(id)! }
  return blocks.map((b) => ({ ...b, id: uid('b-'), ...(b.supersetId ? { supersetId: remap(b.supersetId) } : {}) }))
}

/** Un allenamento diventa un modello (senza data, stato, feedback, presenze). */
export const templateFromSession = (s: WorkoutSession, name: string): WorkoutTemplate => ({
  id: uid('tpl-'), name: name.trim().slice(0, 80) || s.title.trim() || 'Modello', discipline: s.discipline, coachNotes: s.coachNotes, blocks: cloneBlocks(s.blocks), updatedAt: nowISO(),
})

/** Applica un modello a un allenamento nuovo: titolo, disciplina, note e blocchi (con id nuovi); data e autore restano. */
export const applyTemplate = (s: WorkoutSession, tpl: WorkoutTemplate): WorkoutSession => ({
  ...s, title: tpl.name, discipline: tpl.discipline, coachNotes: tpl.coachNotes, blocks: cloneBlocks(tpl.blocks),
})

/** Scheda condivisa con un atleta (posto 1-5) a partire da un modello del coach: blocchi copiati con id nuovi, poi il coach la può affinare. */
export const sheetFromTemplate = (tpl: WorkoutTemplate, slot: SheetSlot): StrengthSheet => ({
  id: `sheet-${slot}`, slot, name: tpl.name, notes: tpl.coachNotes, blocks: cloneBlocks(tpl.blocks), updatedAt: nowISO(),
})
/** Inserisce/sostituisce la scheda nel posto indicato (una lapide precedente non conta più). */
export const putSheet = (db: TrainingPlanDatabase, sheet: StrengthSheet, by: string): TrainingPlanDatabase => {
  const entry = { ...sheet, id: `sheet-${sheet.slot}`, updatedAt: nowISO() }
  const deleted = { ...db.deleted }; delete deleted[entry.id]
  const rest = (db.strengthSheets ?? []).filter((x) => x.id !== entry.id)
  return { ...db, strengthSheets: [...rest, entry].sort((a, b) => a.slot - b.slot), deleted, meta: touch(db, by) }
}
export const dropSheet = (db: TrainingPlanDatabase, slot: SheetSlot, by: string): TrainingPlanDatabase => ({
  ...db, strengthSheets: (db.strengthSheets ?? []).filter((x) => x.slot !== slot), deleted: { ...db.deleted, [`sheet-${slot}`]: nowISO() }, meta: touch(db, by),
})

export const upsertTemplate = (r: CoachRegistry, tpl: WorkoutTemplate): CoachRegistry => {
  const entry = { ...tpl, updatedAt: nowISO() }
  const deleted = { ...r.deleted }; delete deleted[tpl.id]
  const exists = r.templates.some((x) => x.id === tpl.id)
  const templates = exists ? r.templates.map((x) => (x.id === tpl.id ? entry : x)) : [...r.templates, entry]
  return { ...r, templates: templates.slice(-MAX_TEMPLATES), deleted, updatedAt: nowISO() }
}
export const removeTemplate = (r: CoachRegistry, id: string): CoachRegistry => ({
  ...r, templates: r.templates.filter((x) => x.id !== id), deleted: { ...r.deleted, [id]: nowISO() }, updatedAt: nowISO(),
})

// ---------- statistiche ----------
export const sessionsOn = (db: TrainingPlanDatabase, date: string) => db.sessions.filter((s) => s.date === date)
export const inRange = (db: TrainingPlanDatabase, from: string, to: string) => db.sessions.filter((s) => s.date >= from && s.date <= to)

export interface PeriodStats { planned: number; done: number; partial: number; skipped: number; minutes: number; km: number; avgRpe: number | null }

export const periodStats = (sessions: WorkoutSession[]): PeriodStats => {
  const st: PeriodStats = { planned: sessions.length, done: 0, partial: 0, skipped: 0, minutes: 0, km: 0, avgRpe: null }
  let rpeSum = 0, rpeN = 0
  for (const s of sessions) {
    if (s.status === 'done') st.done++
    else if (s.status === 'partial') st.partial++
    else if (s.status === 'skipped') st.skipped++
    if (s.status === 'done' || s.status === 'partial') {
      st.minutes += s.feedback?.durationMin ?? 0
      st.km += s.feedback?.distanceKm ?? 0
      if (s.feedback?.rpe) { rpeSum += s.feedback.rpe; rpeN++ }
    }
  }
  st.avgRpe = rpeN ? rpeSum / rpeN : null
  return st
}

export const lastCompleted = (db: TrainingPlanDatabase): WorkoutSession | null =>
  db.sessions.filter((s) => s.status === 'done' || s.status === 'partial').sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
