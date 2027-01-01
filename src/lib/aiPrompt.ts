import { DISCIPLINES_LIST } from './db'

/**
 * Prompt da incollare in qualsiasi AI (ChatGPT, Claude, Gemini…) insieme a un file con un piano di allenamento già fatto
 * (PDF, Excel, Word, foto, testo…): l'AI lo trasforma nel JSON importabile dall'app. Le discipline si leggono dal codice,
 * così il prompt resta allineato quando se ne aggiungono.
 */

const DISC: Record<string, { it: string; en: string }> = {
  fondo_lento: { it: 'corsa continua lenta: fondo lento, rigenerante, recupero, lungo lento', en: 'slow steady running: easy run, recovery run, long slow run' },
  fondo_veloce: { it: 'corsa continua veloce: fondo medio, soglia, ritmo gara continuo', en: 'fast steady running: tempo, threshold, continuous race pace' },
  fondo_progressivo: { it: 'corsa continua a ritmo crescente: progressivo, fartlek crescente', en: 'steady running with increasing pace: progression run' },
  corsa_intervalli: { it: 'ripetute e intervalli di corsa: warm up, uno o più main set (ripetute × distanza a un passo, con recupero), cool down', en: 'running intervals: warm up, one or more main sets (reps × distance at a pace, with recovery), cool down' },
  gara: { it: 'gara o competizione (obiettivo dell’atleta): nome della gara, in "target" distanza e tempo obiettivo; niente blocchi', en: 'race or competition (the athlete’s goal): race name, distance and target time in "target"; no blocks' },
  potenziamento: { it: 'palestra e potenziamento: schede di forza, pesi, core, pliometria, mobilità', en: 'gym and strengthening: strength sheets, weights, core, plyometrics, mobility' },
}
export const disciplineHint = (id: string, lang: 'it' | 'en') => DISC[id]?.[lang]

/** Esempio incluso nel prompt: deve restare importabile (c'è un test). */
export const PROMPT_EXAMPLE = {
  format: 'trainer-team-plan',
  version: 1,
  athlete: 'Nome Cognome',
  sessions: [
    {
      date: '2026-03-02', title: 'Ripetute 6×800 m', discipline: 'corsa_intervalli', coachNotes: 'Stesso passo su tutte le ripetute.',
      blocks: [
        { phase: 'warmup', title: 'Corsa facile + andature', duration: "15'" },
        { phase: 'main', title: 'Ripetute', sets: '6', distance: '800 m', pace: '4:05 /km', rest: "90''" },
        { phase: 'cooldown', title: 'Defaticamento', duration: "10'" },
      ],
      status: 'done',
      feedback: { comment: 'Risultato: 6 ripetute tra 3:15 e 3:20. Sensazioni: buone, ultima dura.', rpe: 7, durationMin: 62, feel: 'good' },
    },
    {
      day: 3, week: 0, title: 'Forza gambe', discipline: 'potenziamento',
      blocks: [
        { phase: 'main', title: 'Back squat', sets: '4', reps: '6', load: '70 kg', rest: "2'" },
        { phase: 'main', title: 'Trazioni', supersetId: 'A', sets: '3', reps: '8', rest: "60''" },
        { phase: 'main', title: 'Plank', supersetId: 'A', sets: '3', duration: "45''", rest: "60''" },
      ],
    },
  ],
}

export interface PromptOptions { lang: 'it' | 'en'; athleteName?: string; today: string }

export const buildImportPrompt = ({ lang, athleteName, today }: PromptOptions): string => {
  const year = today.slice(0, 4)
  const name = athleteName?.trim() || (lang === 'it' ? 'Nome Cognome' : 'First Last')
  const example = JSON.stringify({ ...PROMPT_EXAMPLE, athlete: name }, null, 2)
  const disciplines = DISCIPLINES_LIST.map((id) => `- ${id}: ${disciplineHint(id, lang) ?? id}`).join('\n')
  const multi = JSON.stringify({ format: 'trainer-team-coach-export', version: 1, athletes: [{ athleteName: lang === 'it' ? 'Atleta 1' : 'Athlete 1', plan: { format: 'trainer-team-plan', version: 1, athlete: lang === 'it' ? 'Atleta 1' : 'Athlete 1', sessions: ['…'] } }] })

  if (lang === 'en') {
    return `You convert a training plan into a JSON file for the app "Training Plan". I am attaching a file (PDF, Excel, Word, photo, text…) that contains a ready-made training plan${athleteName ? ` for ${name}` : ''}.

GOAL: read the WHOLE file and reply with ONLY valid JSON (no text before or after, no comments, no markdown), in the format below.

FORMAT
${example}

FIELDS
- Session: date ("YYYY-MM-DD") OR day (1 = Monday … 7 = Sunday) with optional week (0 = first week); title; discipline; coachNotes; blocks; status; feedback.
- Block: phase ("warmup" | "main" | "cooldown"), title, and only if present in the file (all as text): sets, reps, distance, duration, pace, zone, load, rest, equipment, notes, supersetId (same short text, e.g. "A", on consecutive exercises performed as a superset).
- status: "planned" | "done" | "partial" | "skipped". feedback: comment (text), rpe (number 1-10), durationMin (number), distanceKm (number), avgPace (text), feel ("great" | "good" | "ok" | "tired" | "bad").
- discipline must be one of these ids (if unsure use "potenziamento"):
${disciplines}

RULES
1. One session per workout. Two workouts on the same day = two sessions. Rest days with nothing to record are NOT included.
2. Dates: if the file has real dates, use "date" (if the year is missing assume ${year}). If it only has weekdays or "week 1, 2…", use "day" and "week" instead of "date".
3. title: short (max 64 characters). Do not lose information: whatever does not fit a field goes in the block "notes" or in "coachNotes". Keep units and notation as in the file (e.g. "4x1000 m", "@4'05"/km", "90''"). Never invent data.
4. Split into warmup / main / cooldown when it is clear; otherwise a single "main" block.
5. If the file also contains results or a training log (what was actually done): set status ("done", "partial", "skipped") and fill feedback (put the result and the feelings in "comment"; add rpe/durationMin/distanceKm/avgPace only when they are explicit). Without results: status "planned" and no feedback.
6. If the file contains several athletes, use this multi-athlete format with one entry per athlete: ${multi}
7. If the file is too long for a single reply, return a complete, valid JSON for the first part (for example the first months) and I will ask for the next part.
8. If something essential is truly ambiguous (year, athlete, which month), ask ONE short question first; otherwise go ahead.
9. The plan is ONLY the day-by-day program (workouts on dates or weekdays). Sheets or tabs that hold strength / gym sheets (lists of exercises with sets and reps, not tied to a date, e.g. "Sheet 1", "Gym", "Scheda A") are NOT days: never turn them into sessions. Put each one in a top-level "sheets" list next to "sessions", in this shape: "sheets": [{"name": "Sheet 1", "notes": "", "blocks": [{"phase": "main", "title": "Back squat", "sets": "4", "reps": "6", "load": "70 kg"}]}] (same block fields as above). The app imports them separately into the coach's strength library.

BEFORE REPLYING, CHECK: valid JSON, no trailing commas, valid dates, disciplines from the list, nothing invented.`
  }
  return `Converti un piano di allenamento in un file JSON per l'app «Training Plan». Ti allego un file (PDF, Excel, Word, foto, testo…) che contiene un piano di allenamento già fatto${athleteName ? ` per ${name}` : ''}.

OBIETTIVO: leggi TUTTO il file e rispondi con SOLO un JSON valido (nessun testo prima o dopo, nessun commento, niente markdown), nel formato qui sotto.

FORMATO
${example}

CAMPI
- Sessione: date ("AAAA-MM-GG") OPPURE day (1 = lunedì … 7 = domenica) con week facoltativo (0 = prima settimana); title; discipline; coachNotes; blocks; status; feedback.
- Blocco: phase ("warmup" | "main" | "cooldown"), title e, solo se presenti nel file (tutti come testo): sets, reps, distance, duration, pace, zone, load, rest, equipment, notes, supersetId (stesso testo breve, es. "A", su esercizi consecutivi eseguiti in superset).
- status: "planned" | "done" | "partial" | "skipped". feedback: comment (testo), rpe (numero 1-10), durationMin (numero), distanceKm (numero), avgPace (testo), feel ("great" | "good" | "ok" | "tired" | "bad").
- discipline deve essere uno di questi id (se non sei sicuro usa "potenziamento"):
${disciplines}

REGOLE
1. Una sessione per ogni allenamento. Due allenamenti nello stesso giorno = due sessioni. I giorni di riposo senza nulla da registrare NON vanno inseriti.
2. Date: se nel file ci sono date vere usa "date" (se manca l'anno considera ${year}). Se ci sono solo giorni della settimana o "settimana 1, 2…", usa "day" e "week" al posto di "date".
3. title: breve (max 64 caratteri). Non perdere informazioni: ciò che non entra in un campo va in "notes" del blocco o in "coachNotes". Mantieni unità e notazione del file (es. "4x1000 m", "@4'05"/km", "90''"). Non inventare dati.
4. Dividi in warmup / main / cooldown quando è evidente; altrimenti un solo blocco "main".
5. Se il file contiene anche i risultati o il diario (cosa è stato fatto davvero): imposta status ("done", "partial", "skipped") e compila feedback (risultato e sensazioni in "comment"; aggiungi rpe/durationMin/distanceKm/avgPace solo se espliciti). Senza risultati: status "planned" e nessun feedback.
6. Se il file contiene più atleti usa questo formato multi-atleta, una voce per atleta: ${multi}
7. Se il file è troppo lungo per una sola risposta, restituisci un JSON completo e valido per la prima parte (per esempio i primi mesi) e ti chiederò la parte successiva.
8. Se un'informazione essenziale è davvero ambigua (anno, atleta, quale mese), fai UNA breve domanda prima; altrimenti procedi.
9. Il piano è SOLO il programma giorno per giorno (allenamenti con una data o un giorno della settimana). I fogli o le sezioni con le schede di palestra / potenziamento (elenchi di esercizi con serie e ripetizioni, senza data, per esempio «Scheda 1», «Gym», «Scheda A») NON sono giorni: non farne mai delle sessioni. Mettili in un elenco di primo livello "sheets" accanto a "sessions", in questa forma: "sheets": [{"name": "Scheda 1", "notes": "", "blocks": [{"phase": "main", "title": "Back squat", "sets": "4", "reps": "6", "load": "70 kg"}]}] (stessi campi dei blocchi qui sopra). L'app le importa a parte nella libreria di potenziamento del coach.

PRIMA DI RISPONDERE CONTROLLA: JSON valido, niente virgole finali, date valide, discipline dalla lista, niente di inventato.`
}
