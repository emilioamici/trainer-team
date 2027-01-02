import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { t } from '../i18n'
import { blankGoal, blankSession, duplicateSession, putSheet, removeSession, setChosenSlots, setLog, upsertSession } from '../lib/db'
import { isGoal, timerBlocksOf } from '../lib/disciplines'
import { AddChoiceSheet, GoalEditor } from './GoalEditor'
import { StravaImportSheet } from './StravaImport'
import { stravaAvailable } from '../services/stravaService'
import { addDays } from '../lib/dates'
import type { Source, TrainingPlanDatabase, UserRole, WorkoutBlock, WorkoutSession } from '../types'
import { useEngine } from '../state/store'
import { FeedbackSheet, WorkoutDetail, WorkoutEditor } from './Workout'
import { TemplateNameSheet } from './TemplateSheets'
import { QuickTimer, WorkoutTimer } from './WorkoutTimer'
import { buildSteps, parseSets } from '../lib/timer'
import { suggestKg, wantsWeight, weightsOf } from '../lib/gymLoads'
import { copyText } from '../lib/files'
import { loadCoachMascotDataUrl, loadLogoDataUrl } from '../lib/logo'
import { buildPlanPdf, planPdfFileName } from '../lib/planPdf'
import { sessionText, whatsappUrl } from '../lib/sessionText'
import { usePdfExport } from '../lib/usePdfExport'

/** Gestisce dettaglio / editor / feedback di una sessione del piano attivo. */
export function useWorkoutSheets(src: Source | null, db: TrainingPlanDatabase | null, canEdit: boolean, canLog: boolean): {
  node: ReactNode; openDetail: (s: WorkoutSession) => void; openNew: (date: string) => void; openFeedback: (s: WorkoutSession) => void
  openTimer: (s: WorkoutSession, blockIds?: string[]) => void; openQuickTimer: () => void
  /** l'atleta può importare da Strava un allenamento fatto in un giorno senza nulla nel piano */
  stravaImport: boolean; openStravaImport: (date: string) => void
} {
  const e = useEngine()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [editing, setEditing] = useState<WorkoutSession | null>(null)
  const [fbId, setFbId] = useState<string | null>(null)
  const [timerId, setTimerId] = useState<string | null>(null)
  const [timerBlocks, setTimerBlocks] = useState<string[] | null>(null) // null = tutto l'allenamento
  const [quick, setQuick] = useState(false)
  const [tplFor, setTplFor] = useState<WorkoutSession | null>(null) // allenamento da salvare come modello
  const [fbMin, setFbMin] = useState<number | undefined>(undefined)
  const [choiceDate, setChoiceDate] = useState<string | null>(null) // «+»: allenamento o obiettivo
  const [goal, setGoal] = useState<WorkoutSession | null>(null)
  const by: UserRole = src?.kind === 'linked' ? 'athlete' : e.role
  const [importDate, setImportDate] = useState<string | null>(null) // giorno libero: import da Strava
  // solo chi registra i propri allenamenti (atleta o piano personale): il coach non importa le sue attività nel piano di un atleta
  const ownLog = canLog && (by === 'athlete' || src?.kind === 'personal')
  const stravaAllowed = e.stravaAllowed()
  const [stravaOn, setStravaOn] = useState(false)
  useEffect(() => { if (ownLog && stravaAllowed) void stravaAvailable().then(setStravaOn); else setStravaOn(false) }, [ownLog, stravaAllowed])
  const pdf = usePdfExport()
  const planName = db?.athlete.name
  const share = {
    whatsapp: (s: WorkoutSession) => { window.open(whatsappUrl(sessionText(s, planName)), '_blank', 'noopener') },
    copy: async (s: WorkoutSession) => { e.notify((await copyText(sessionText(s, planName))) ? t('Testo copiato') : t('Copia non riuscita')) },
    pdf: (s: WorkoutSession) => { if (db) void pdf.make(s.id, async () => ({ blob: await buildPlanPdf(db, { sessionIds: [s.id], withFeedback: true, logoDataUrl: await loadLogoDataUrl(), mascotDataUrl: await loadCoachMascotDataUrl(), coachName: e.role === 'coach' ? e.coachLabel() ?? undefined : undefined }), name: planPdfFileName(db, `allenamento-${s.date}`) })) },
    pdfBusy: pdf.busy !== null,
    pdfReady: !!pdf.ready && pdf.ready.key === detailId,
    pdfSave: pdf.save,
  }

  const live = (id: string | null) => (id && db ? db.sessions.find((s) => s.id === id) ?? null : null)
  const detail = live(detailId)
  const fb = live(fbId)
  const timerS = live(timerId)
  const timerAll = useMemo(() => (timerS ? timerBlocksOf(timerS, db?.strengthSheets) : []), [timerS, db?.strengthSheets])
  const timerSteps = useMemo(() => buildSteps(timerBlocks ? timerAll.filter((b) => timerBlocks.includes(b.id)) : timerAll), [timerAll, timerBlocks])
  // palestra: «Avvia allenamento» chiede il peso a fine serie (solo a chi registra i propri allenamenti)
  const gymBlocks = useMemo(() => (timerS?.discipline === 'potenziamento' && canLog ? timerAll.filter((b) => (!timerBlocks || timerBlocks.includes(b.id)) && wantsWeight(b)) : []), [timerS?.discipline, canLog, timerAll, timerBlocks])
  const gym = timerS && src && gymBlocks.length ? {
    blocks: gymBlocks,
    suggest: (b: WorkoutBlock, set: number, cur: Record<string, number | null>) => suggestKg(b, set, e.loads(), { first: e.gymFirst(src.id), current: weightsOf(cur, b, parseSets(b.sets)) }),
    onWeights: (w: Record<string, number | null>) => {
      const entries = gymBlocks.map((b) => ({ block: b, kg: weightsOf(w, b, parseSets(b.sets)) })).filter((x) => x.kg.some((k) => typeof k === 'number'))
      if (!entries.length) return
      const r = e.saveGymLoads(src.id, timerS, entries)
      e.notify(r.cells ? t('Pesi salvati: li scrivo nel foglio del coach') : r.outOfRange ? t('Pesi salvati nell’app: questa settimana non ha una colonna nel foglio') : t('Pesi salvati'))
    },
  } : undefined
  const suggestions = [...new Set((db?.sessions ?? []).map((s) => s.title).filter(Boolean))]

  // il coach (o chi può modificare il piano) sceglie tra allenamento e obiettivo; l'atleta che può solo registrare aggiunge un obiettivo
  const openNew = useCallback((date: string) => { if (canEdit) setChoiceDate(date); else if (canLog) setGoal(blankGoal(date, by)) }, [by, canEdit, canLog])

  return {
    openDetail: (s) => setDetailId(s.id),
    openNew,
    openFeedback: (s) => { setFbMin(undefined); setFbId(s.id) },
    openTimer: (s, ids) => { setTimerBlocks(ids ?? null); setTimerId(s.id) },
    openQuickTimer: () => setQuick(true),
    stravaImport: stravaOn,
    openStravaImport: (date) => setImportDate(date),
    node: (
      <>
        <WorkoutDetail
          s={detail}
          onClose={() => setDetailId(null)}
          canEdit={canEdit || (!!detail && isGoal(detail.discipline) && canLog)}
          canLog={canLog}
          onEdit={(s) => { setDetailId(null); if (isGoal(s.discipline)) setGoal(s); else setEditing(s) }}
          onChooseSheet={canLog ? (s, slots) => { if (src) e.mutate(src.id, (d) => setChosenSlots(d, s.id, slots, e.by())) } : undefined}
          onFeedback={(s) => { setDetailId(null); setFbMin(undefined); setFbId(s.id) }}
          share={share}
          sheets={db?.strengthSheets}
          onSaveTemplate={canEdit ? (s) => setTplFor(s) : undefined}
          onStartTimer={canLog || canEdit ? (s, ids) => { setDetailId(null); setTimerBlocks(ids ?? null); setTimerId(s.id) } : undefined}
          onDuplicate={(s) => { if (src) { e.mutate(src.id, (d) => upsertSession(d, duplicateSession(s, addDays(s.date, 7)), e.by())); e.announce(src.id, { type: 'plan', title: s.title }); e.notify(t('Duplicato alla settimana successiva')) } setDetailId(null) }}
          onDelete={(s) => { if (src) { e.mutate(src.id, (d) => removeSession(d, s.id, e.by())); e.announce(src.id, { type: 'plan' }) } setDetailId(null) }}
        />
        <WorkoutEditor
          open={!!editing}
          initial={editing}
          onClose={() => setEditing(null)}
          suggestions={suggestions}
          templates={e.templates()}
          onDeleteTemplate={(id) => e.removeTemplate(id)}
          sheets={db?.strengthSheets}
          onSave={(s, newSheet) => { if (src) { e.mutate(src.id, (d) => upsertSession(newSheet ? putSheet(d, newSheet, e.by()) : d, s, e.by())); e.announce(src.id, { type: 'plan', title: s.title }); e.notify(t('Allenamento salvato')) } }}
        />
        <FeedbackSheet s={fb} sheets={db?.strengthSheets} defaultDurationMin={fbMin} onClose={() => setFbId(null)}
          onSave={(status, f) => { if (src && fb) { e.mutate(src.id, (d) => setLog(d, fb.id, status, f, e.by())); e.announce(src.id, { type: 'log', session: { ...fb, feedback: f }, status }); e.notify(t('Feedback salvato: il coach lo vedrà alla prossima sincronizzazione')) } }} />
        <WorkoutTimer
          open={!!timerS}
          title={timerBlocks && timerS ? timerAll.filter((b) => timerBlocks.includes(b.id)).map((b) => b.title).filter(Boolean).join(' + ') || t('Timer') : timerS?.title || t('Allenamento')}
          steps={timerSteps}
          onClose={() => setTimerId(null)}
          gym={gym}
          onFinish={canLog && timerS && !timerBlocks ? (min) => { setTimerId(null); setFbMin(min); setFbId(timerS.id) } : undefined}
        />
        <AddChoiceSheet open={!!choiceDate} onClose={() => setChoiceDate(null)}
          onWorkout={() => { if (choiceDate) setEditing(blankSession(choiceDate, by)) }}
          onGoal={() => { if (choiceDate) setGoal(blankGoal(choiceDate, by)) }} />
        <GoalEditor initial={goal} onClose={() => setGoal(null)}
          onSave={(s) => { if (src) { e.mutate(src.id, (d) => upsertSession(d, s, e.by())); e.announce(src.id, { type: 'plan', title: s.title }); e.notify(t('Obiettivo salvato')) } }} />
        <StravaImportSheet date={importDate} onClose={() => setImportDate(null)}
          onImport={(x) => {
            if (!src || !importDate) return
            const s: WorkoutSession = { ...blankSession(importDate, by), title: x.title, discipline: x.discipline }
            e.mutate(src.id, (d) => setLog(upsertSession(d, s, e.by()), s.id, 'done', x.feedback, e.by()))
            e.announce(src.id, { type: 'log', session: { ...s, status: 'done', feedback: x.feedback }, status: 'done' })
            e.notify(t('Allenamento importato da Strava: aggiungi sforzo e sensazioni'))
            // subito il feedback, con i dati di Strava già dentro, per RPE, sensazioni e commento
            setFbMin(undefined); setFbId(s.id)
          }} />
        <QuickTimer open={quick} onClose={() => setQuick(false)} />
        <TemplateNameSheet s={tplFor} onSave={(name) => { if (tplFor) { e.saveTemplate(tplFor, name); e.notify(t('Modello salvato')) } }} onClose={() => setTplFor(null)} />
      </>
    ),
  }
}
