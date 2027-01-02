export type UserRole = 'athlete' | 'coach'

export type TargetKind = 'individual' | 'group'

/** 'gara' = obiettivo dell'atleta (per ora l'unico tipo): occupa una giornata del piano, la aggiungono e modificano coach e atleta. */
export type Discipline = 'fondo_lento' | 'fondo_veloce' | 'fondo_progressivo' | 'corsa_intervalli' | 'potenziamento' | 'gara'

export type Phase = 'warmup' | 'main' | 'cooldown'
export type SessionStatus = 'planned' | 'done' | 'partial' | 'skipped'
export type Feel = 'great' | 'good' | 'ok' | 'tired' | 'bad'

/** Un blocco dell'allenamento: tutti i campi di dettaglio sono facoltativi e testuali (flessibili). */
export interface WorkoutBlock {
  id: string
  phase: Phase
  title: string
  sets?: string // serie
  reps?: string // ripetizioni
  distance?: string // es. "1 km", "400 m"
  duration?: string // es. "20'"
  pace?: string // es. "4:50 /km"
  zone?: string // es. "Z2"
  load?: string // es. "Manubri 12 kg", "Bilanciere 40 kg", "Trap Bar 65 kg"
  rest?: string // es. "90''"
  notes?: string
  equipment?: string // attrezzo principale consigliato
  supersetId?: string // blocchi consecutivi con lo stesso id formano un superset
  // foglio «Palestra» del coach: riga dell'esercizio e colonne «CARICHI UTILIZZATI DAL CLIENTE» (1° sett … 10° sett)
  sheetRow?: number // riga 1-based
  weekCol?: number // colonna (0-based) della 1° settimana
  weeks?: number // quante settimane ha il foglio
  loads?: string[] // pesi già scritti, una voce per settimana ('' = vuota)
}

/** Risultato di una fase di una corsa a intervalli (Warm up · Main set · Cool down), per esempio da Strava. */
/** Un giro/ripetuta (da Strava): distanza in metri, tempo in secondi, passo al km. */
export interface Split { distanceM?: number; sec?: number; pace?: string }
export interface PhaseResult { distanceKm?: number; durationMin?: number; avgPace?: string; strava?: boolean /* importato da Strava */; splits?: Split[] }

export interface WorkoutFeedback {
  phases?: Partial<Record<'warmup' | 'main' | 'cooldown', PhaseResult>>
  strava?: boolean // distanza, durata e passo importati da Strava
  splits?: Split[] // giri/ripetute importati da Strava (corse non a intervalli o totali)
  sheetSlots?: SheetSlot[] // potenziamento: schede eseguite dall'atleta (se il coach non ne ha assegnate)
  durationMin?: number
  distanceKm?: number
  avgPace?: string
  rpe?: number // 1-10
  feel?: Feel
  comment?: string
  loggedAt: string
}

/** Obiettivo di una corsa continua (i «fondi»): testi liberi, tutti facoltativi. */
export interface RunTarget {
  distance?: string // es. "12 km"
  duration?: string // es. "60'"
  pace?: string // es. "5:30 /km"
}

export type SheetSlot = 1 | 2 | 3 | 4 | 5

/** Scheda di potenziamento condivisa dal coach con un atleta: 5 posti (scheda 1-5), nel file dell'atleta. */
export interface StrengthSheet {
  id: string // "sheet-1" … "sheet-3"
  slot: SheetSlot
  name: string
  notes: string
  blocks: WorkoutBlock[]
  updatedAt: string
}

export interface WorkoutSession {
  id: string
  date: string // YYYY-MM-DD (data locale)
  title: string
  discipline: Discipline
  blocks: WorkoutBlock[]
  /** obiettivo dei fondi (corsa continua) */
  target?: RunTarget
  /** potenziamento: quali schede (1-5, anche più di una, es. attivazione + giorno 1 + scarico) condivise con l'atleta */
  sheetSlots?: SheetSlot[]
  /** potenziamento senza schede del coach: le schede che l'atleta sceglie di fare (parte «log», la scrive l'atleta) */
  chosenSlots?: SheetSlot[]
  coachNotes: string
  createdBy: UserRole
  // parte "piano" (coach/autore) e parte "log" (atleta) hanno marche temporali separate:
  // se coach e atleta lavorano insieme sulla stessa sessione non si perdono a vicenda.
  planUpdatedAt: string
  status: SessionStatus
  feedback: WorkoutFeedback | null
  logUpdatedAt: string
  updatedAt: string
  // Registro presenze per gruppi scuola tennis:
  attendance?: string[]
  /** Riga 1-based e nome del foglio Google Sheets di origine (per scrivere i feedback nelle colonne C:F). */
  sheetRow?: number
  sheetName?: string
}

export interface ScheduleSlot {
  id: string
  day: string // es. "Lunedì", "Martedì", oppure data "YYYY-MM-DD"
  startTime: string // "15:30"
  endTime: string // "17:00"
}

/** Sport dell'atleta (anagrafica): decide la mascotte (vedi lib/mascots.ts). */
export type SportId = 'corsa' | 'palestra' | 'hyrox' | 'spartan'

/** Mascotte dell'atleta scelta dal coach (vedi lib/mascots.ts). */
export type AthleteMascotId = 'atleta' | 'atleta-f'

export interface AthleteProfile {
  id: string
  name: string
  focus: string // disciplina/obiettivo, es. "Agonistica U16" o "Pro ATP"
  email: string | null
  athleteCanEdit: boolean // l'atleta può creare/modificare allenamenti nel file del coach
  stravaEnabled?: boolean // il coach abilita il collegamento a Strava per questo atleta
  coachName: string | null
  updatedAt: string
  targetKind?: TargetKind // 'individual' (professionista) o 'group' (gruppo scuola tennis)
  members?: string[] // componenti del gruppo scuola tennis
  schedule?: string // giorni e orari in palestra (es. "Lun - Mer - Ven 15:30 - 17:00")
  color?: string // id colore tema (es. 'blue', 'yellow', 'emerald', ecc.)
  icon?: string // id icona (es. 'users', 'trophy', 'flame', ecc.)
  scheduleSlots?: ScheduleSlot[] // slot strutturati giorno/orario
  mascot?: AthleteMascotId // ragazzo o ragazza: variante della mascotte scelta dal coach
  sport?: SportId // sport dell'atleta (anagrafica): la mascotte è quella dello sport
}

export interface DbMeta {
  dbId: string
  createdAt: string
  updatedAt: string
  updatedBy: string
  revision: number
}

/** Una misurazione/test fisico (salto, sprint, massimale…): un valore a una data, per costruire lo storico e il grafico. */
export interface Measurement {
  id: string
  date: string // AAAA-MM-GG
  /** id di una misura predefinita (cmj, squat…) oppure «custom» con `label` e `unit` scelti dal coach */
  metric: string
  label?: string
  unit?: string
  value: number
  note?: string
  updatedAt: string
}

export interface TrainingPlanDatabase {
  schemaVersion: number
  meta: DbMeta
  athlete: AthleteProfile
  sessions: WorkoutSession[]
  /** test e misurazioni (campo facoltativo: i file e i client più vecchi non lo conoscono e lo ignorano) */
  measurements?: Measurement[]
  /** schede di potenziamento condivise dal coach (facoltativo: i client più vecchi lo ignorano) */
  strengthSheets?: StrengthSheet[]
  deleted: Record<string, string> // lapidi: id → data di eliminazione
}

export interface RegistryEntry {
  /** condivisione annullata dal coach (atleta singolo): il codice non è attivo finché non si invita di nuovo */
  shareClosed?: boolean
  athleteId: string
  name: string
  focus: string
  email: string | null
  fileId: string | null // null = solo locale (Google non collegato)
  addedAt: string
  invitedAt: string | null
  updatedAt: string
  targetKind?: TargetKind
  members?: string[]
  schedule?: string
  color?: string
  icon?: string
  scheduleSlots?: ScheduleSlot[]
  mascot?: AthleteMascotId
  sport?: SportId
  /** tariffa per lezione in euro: resta nel registro privato del coach, non nel file dell'atleta */
  rate?: number
}

/** Modello di allenamento riutilizzabile (sta nel registro del coach, quindi si ritrova su ogni suo dispositivo): una sessione senza data né registro. */
export interface WorkoutTemplate {
  id: string
  name: string
  discipline: Discipline
  coachNotes: string
  blocks: WorkoutBlock[]
  updatedAt: string
}

export interface CoachRegistry {
  schemaVersion: number
  coachName: string
  athletes: RegistryEntry[]
  templates: WorkoutTemplate[]
  deleted: Record<string, string>
  updatedAt: string
}

export type SourceKind = 'personal' | 'coach-athlete' | 'linked' | 'demo'

/** Un "piano" attivo: un file JSON (su Drive o solo locale). */
export interface Source {
  id: string // chiave della cache locale
  kind: SourceKind
  fileId: string | null
  name: string
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'pending' | 'offline' | 'auth' | 'error'
