import { useEffect, useRef, useState } from 'react'
import { Copy, Download, FileSpreadsheet, FileText, FileUp, Loader2, Sparkles, Wand2 } from 'lucide-react'
import { lang, t } from '../i18n'
import { extractSheets } from '../lib/sheetsIO'
import { ExcelSheetsPicker, type PendingXlsx } from './ExcelSheetsPicker'
import { isXlsx, listXlsxSheets, readSheets } from '../services/xlsx'
import { readExcelPlan } from '../lib/excelPlan'
import { buildExcelTemplate } from '../lib/excelTemplate'
import { buildImportPrompt } from '../lib/aiPrompt'
import { copyText, downloadJSON, readFileText, saveFile } from '../lib/files'
import { loadCoachMascotDataUrl, loadLogoDataUrl } from '../lib/logo'
import { buildPlanPdf, planPdfFileName, sessionsForPdf } from '../lib/planPdf'
import { usePdfExport } from '../lib/usePdfExport'
import { addDays, todayISO, weekStart } from '../lib/dates'
import { addSessions, replaceSessions } from '../lib/db'
import {
  cloneSessionsWithNewIds,
  exportAllAthletes,
  exportPlan,
  isMultiAthletePlan,
  parseMultiAthletePlan,
  parsePlanFile,
  templatePlan,
} from '../lib/planIO'
import { slug } from '../lib/ids'
import { aiAvailable, convertWithAi } from '../services/aiService'
import { getToken } from '../services/googleDriveService'
import { WorkerError } from '../services/workerService'
import { useEngine } from '../state/store'
import type { Source, TrainingPlanDatabase } from '../types'
import { Field, Fold, Notice, Segmented, SelectField, Sheet, TextArea, TextField, Toggle } from './ui'

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export function ImportExportSheet({
  open,
  onClose,
  src: initialSrc,
  db: initialDb,
  week,
  canEdit: initialCanEdit,
  initialAthleteSourceId,
}: {
  open: boolean
  onClose: () => void
  src?: Source | null
  db?: TrainingPlanDatabase | null
  week?: string
  canEdit?: boolean
  initialAthleteSourceId?: string | null
}) {
  const e = useEngine()
  const today = todayISO()
  const defaultWeek = week ?? weekStart(today)
  const allSources = e.sources()
  const coachAthleteSources = allSources.filter((s) => s.kind === 'coach-athlete' || s.kind === 'demo')

  const [tab, setTab] = useState<'export' | 'import'>('export')
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    initialAthleteSourceId ?? initialSrc?.id ?? e.active()?.id ?? allSources[0]?.id ?? 'personal',
  )
  const [overwrite, setOverwrite] = useState(false)
  const [importScope, setImportScope] = useState<'selected' | 'all'>('selected')
  const [text, setText] = useState('')
  const [start, setStart] = useState(defaultWeek)
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const aiFile = useRef<HTMLInputElement>(null)
  const [aiOn, setAiOn] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiPart, setAiPart] = useState('')
  const [sheetsDoneFor, setSheetsDoneFor] = useState('')
  const [pendingXlsx, setPendingXlsx] = useState<PendingXlsx | null>(null)
  const [pdfScope, setPdfScope] = useState<'week' | 'all'>('all')
  const [pdfFb, setPdfFb] = useState(false)
  const pdf = usePdfExport()
  const [aiLeft, setAiLeft] = useState<string>('')
  const [localInfo, setLocalInfo] = useState('')
  const thisYear = Number(todayISO().slice(0, 4))
  const [tplYear, setTplYear] = useState(() => (Number(todayISO().slice(5, 7)) >= 10 ? thisYear + 1 : thisYear))

  /** Excel con la struttura solita (foglio programma + schede GIORNO N): letto sul dispositivo, nessuna chiamata all'AI. */
  const runLocal = async (f: File): Promise<boolean> => {
    setErr(''); setLocalInfo('')
    const r = readExcelPlan(await readSheets(f), Number(todayISO().slice(0, 4)), f.name)
    if (!r) return false
    setText(JSON.stringify(r.plan, null, 2))
    setLocalInfo([
      t('Letto sul dispositivo, senza AI: {n} allenamenti dal foglio {sheets}.', { n: r.plan.sessions.length, sheets: r.program.join(', ') }),
      r.plan.sheets.length ? t('Schede di potenziamento: {n} (foglio {sheets}).', { n: r.plan.sheets.length, sheets: r.gym.join(', ') }) : '',
      r.skipped.length ? t('Fogli non letti: {sheets}.', { sheets: r.skipped.join(', ') }) : '',
      t('Le discipline sono dedotte dal testo: controllale dopo l’import.'),
    ].filter(Boolean).join(' '))
    e.notify(t('Fatto: controlla il JSON qui sotto, poi premi «Importa nel piano»'))
    return true
  }
  useEffect(() => { if (open && e.role === 'coach') void aiAvailable().then(setAiOn) }, [open, e.role])

  const runAi = async (f: File, only?: string[]) => {
    setErr(''); setLocalInfo(''); setAiLeft('')
    // Excel con la struttura del template: letto sul dispositivo, nessuna chiamata all'AI
    if (!only && isXlsx(f)) try { if (await runLocal(f)) return } catch { /* formato non riconosciuto: si passa all'AI */ }
    const token = getToken()
    if (!token) { setErr(t('Accedi con Google per usare l’AI.')); return }
    if (!only && isXlsx(f)) {
      try { const list = await listXlsxSheets(f); if (list.length > 1) { setPendingXlsx({ file: f, list }); return } } catch (x) { setErr(x instanceof Error ? x.message : String(x)); return }
    }
    setAiBusy(true)
    try {
      const r = await convertWithAi(f, buildImportPrompt({ lang: lang(), athleteName: currentDb?.athlete.name, today: todayISO() }), token, { chunk: true, sheets: only, onProgress: (n, tot) => setAiPart(t('Parte {n} di {tot}', { n, tot })) })
      setText(r.text)
      setAiLeft(t('Importazioni AI rimaste questo mese: {n} su {tot}', { n: r.remaining, tot: r.limit }))
      if (r.truncated) setErr(t('Il file è molto lungo: la risposta dell’AI si è interrotta e mancano delle parti. Importa un periodo più breve alla volta (per esempio un trimestre).'))
      e.notify(t('Fatto: controlla il JSON qui sotto, poi premi «Importa nel piano»'))
    } catch (x) {
      setErr(x instanceof WorkerError ? x.message : x instanceof Error ? x.message : String(x))
    } finally { setAiBusy(false); setAiPart('') }
  }

  useEffect(() => {
    if (open) {
      setErr('')
      setText('')
      setStart(week ?? weekStart(todayISO()))
      if (initialAthleteSourceId) {
        setSelectedSourceId(initialAthleteSourceId)
      } else if (initialSrc?.id) {
        setSelectedSourceId(initialSrc.id)
      } else if (e.active()?.id) {
        setSelectedSourceId(e.active()!.id)
      }
    }
  }, [open, initialAthleteSourceId, initialSrc?.id, week, e])

  const currentSrc = allSources.find((s) => s.id === selectedSourceId) ?? e.active() ?? initialSrc ?? null
  const currentDb = currentSrc ? e.dbOf(currentSrc.id) : (initialDb ?? null)
  const canEdit = currentSrc ? e.canEditPlan(currentSrc) : (initialCanEdit ?? true)
  const base = `trainer-${slug(currentDb?.athlete.name ?? 'piano')}`

  const exportWeek = week ?? weekStart(today)

  const isMulti = isMultiAthletePlan(text)
  const gymSheets = e.role === 'coach' ? extractSheets(text) : []
  const multiInfo = isMulti
    ? (() => {
        try {
          return parseMultiAthletePlan(text, weekStart(start), 'coach')
        } catch {
          return null
        }
      })()
    : null

  const doExportAll = () => {
    const athletesData = coachAthleteSources
      .map((s) => ({ source: s, db: e.dbOf(s.id)! }))
      .filter((x) => !!x.db)
    downloadJSON('training-plan-tutti-gli-atleti.json', exportAllAthletes(athletesData))
  }

  const doImport = () => {
    setErr('')
    const put = overwrite ? replaceSessions : addSessions
    try {
      const monday = weekStart(start)
      const byRole = e.role === 'coach' && currentSrc?.kind !== 'linked' ? 'coach' : 'athlete'

      if (isMulti) {
        const parsedMulti = parseMultiAthletePlan(text, monday, byRole)
        if (!parsedMulti.athletes.length) {
          setErr(t('Nessuna sessione valida trovata nel file.'))
          return
        }

        let totalSessions = 0
        let matchedCount = 0

        for (const item of parsedMulti.athletes) {
          if (!item.sessions.length) continue
          const match = coachAthleteSources.find((s) => {
            const db = e.dbOf(s.id)
            if (!db) return false
            if (item.athleteId && (db.athlete.id === item.athleteId || s.id === 'athlete:' + item.athleteId)) return true
            return db.athlete.name.trim().toLowerCase() === item.athleteName.trim().toLowerCase()
          })

          if (match) {
            e.mutate(match.id, (d) => put(d, item.sessions, e.by()))
            e.announce(match.id, { type: 'plan' })
            totalSessions += item.sessions.length
            matchedCount++
          }
        }

        if (matchedCount > 0) {
          e.notify(t('Importate {n} sessioni per {k} atleti', { n: totalSessions, k: matchedCount }))
          setText('')
          onClose()
          return
        }

        if (currentSrc && parsedMulti.athletes[0]?.sessions.length) {
          const first = parsedMulti.athletes[0]
          e.mutate(currentSrc.id, (d) => put(d, first.sessions, e.by()))
          e.announce(currentSrc.id, { type: 'plan' })
          e.notify(
            t('Nessun atleta corrispondente trovato: importate {n} sessioni in {name}', {
              n: first.sessions.length,
              name: currentSrc.name,
            }),
          )
          setText('')
          onClose()
          return
        }

        setErr(t('Nessuna sessione valida trovata nel file.'))
        return
      }

      const r = parsePlanFile(text, monday, byRole)
      if (!r.sessions.length) {
        setErr(t('Nessuna sessione valida trovata nel file.'))
        return
      }

      if (e.role === 'coach' && importScope === 'all' && coachAthleteSources.length > 0) {
        for (const s of coachAthleteSources) {
          const sessions = cloneSessionsWithNewIds(r.sessions)
          e.mutate(s.id, (d) => put(d, sessions, e.by()))
          e.announce(s.id, { type: 'plan' })
        }
        e.notify(t('Importate {n} sessioni per {k} atleti', { n: r.sessions.length, k: coachAthleteSources.length }))
        setText('')
        onClose()
        return
      }

      if (!currentSrc) {
        setErr(t('Nessun piano selezionato.'))
        return
      }

      e.mutate(currentSrc.id, (d) => put(d, r.sessions, e.by()))
      e.announce(currentSrc.id, { type: 'plan' })
      e.notify(
        r.skipped
          ? t('Importate {n} sessioni ({k} ignorate)', { n: r.sessions.length, k: r.skipped })
          : t('Importate {n} sessioni', { n: r.sessions.length }),
      )
      setText('')
      onClose()
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x))
    }
  }

  // --- PDF da stampare: settimana o piano intero, con o senza feedback ---
  const pdfRange = pdfScope === 'week' ? { from: exportWeek, to: addDays(exportWeek, 6) } : {}
  const pdfCount = currentDb ? sessionsForPdf(currentDb, pdfRange).length : 0
  const runPdf = (key: 'plan') => {
    if (!currentDb) return
    void pdf.make(key, async () => {
      const [logoDataUrl, mascotDataUrl] = await Promise.all([loadLogoDataUrl(), loadCoachMascotDataUrl()])
      const opts = { ...pdfRange, withFeedback: pdfFb, logoDataUrl, mascotDataUrl, coachName: e.role === 'coach' ? e.coachLabel() ?? undefined : undefined }
      const scope = pdfScope === 'week' ? `-${exportWeek}` : ''
      return { blob: await buildPlanPdf(currentDb, opts), name: planPdfFileName(currentDb, pdfScope === 'week' ? `settimana${scope}` : 'piano') }
    })
  }
  const pdfCard = currentDb ? (
    <div className="space-y-2.5 rounded-2xl border border-outline-variant bg-surface p-3">
      <p className="label !mb-0 flex items-center gap-1.5"><FileText size={14} />{t('PDF da stampare')}</p>
      <Segmented id="pdfscope" value={pdfScope} onChange={setPdfScope} options={[{ value: 'all', label: t('Tutto il piano') }, { value: 'week', label: t('Questa settimana') }]} />
      <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container-high p-2.5">
        <span className="text-sm font-semibold">{t('Includi feedback e RPE')}</span>
        <Toggle checked={pdfFb} onChange={setPdfFb} label={t('Includi feedback e RPE')} />
      </div>
      <button className="btn btn-filled w-full" disabled={!!pdf.busy || pdfCount === 0} onClick={() => runPdf('plan')}>
        {pdf.busy === 'plan' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
        {pdf.busy === 'plan' ? t('Preparo il PDF…') : t('Crea il PDF del piano')}
      </button>
      {pdfCount === 0 && <p className="text-xs text-on-surface-variant">{t('Non c’è ancora nessun allenamento da stampare.')}</p>}
      {pdf.ready && (
        <button className="btn btn-tonal w-full" onClick={pdf.save}>
          <Download size={16} />{t('Il PDF è pronto')} · {t('Salva o condividi il PDF')}
        </button>
      )}
      {pdf.error && <Notice kind="warn">{pdf.error}</Notice>}
    </div>
  ) : null

  return (
    <Sheet open={open} onClose={onClose} title={t('Importa / Esporta')}>
      <ExcelSheetsPicker pending={pendingXlsx} onClose={() => setPendingXlsx(null)} onConfirm={(names) => { const f = pendingXlsx?.file; setPendingXlsx(null); if (f) void runAi(f, names) }} />
      <div className="space-y-4 pb-2">
        {e.role === 'coach' && allSources.length > 1 && (
          <SelectField label={t('Atleta')} value={selectedSourceId} onChange={(ev) => setSelectedSourceId(ev.target.value)}>
            {allSources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.kind === 'demo' ? `(${t('demo')})` : s.kind === 'personal' ? `(${t('Il mio piano')})` : ''}
              </option>
            ))}
          </SelectField>
        )}

        <Segmented
          id="ie"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'export', label: t('Esporta') },
            { value: 'import', label: t('Importa') },
          ]}
        />

        {tab === 'export' ? (
          <div className="space-y-2">
            {currentDb && (
              <>
                {pdfCard}
                <p className="label !mb-0 pt-1">{t('File JSON, per importare altrove')}</p>
                <button
                  className="btn btn-tonal w-full"
                  onClick={() =>
                    downloadJSON(
                      `${base}-settimana-${exportWeek}.json`,
                      exportPlan(currentDb, { from: exportWeek, to: addDays(exportWeek, 6) }),
                    )
                  }
                >
                  <Download size={16} />
                  {t('Questa settimana')}
                </button>
                <button className="btn btn-tonal w-full" onClick={() => downloadJSON(`${base}-piano.json`, exportPlan(currentDb))}>
                  <Download size={16} />
                  {t('Tutto il piano')}
                </button>
                <button
                  className="btn btn-tonal w-full"
                  onClick={() => downloadJSON(`${base}-piano-con-feedback.json`, exportPlan(currentDb, { withLog: true }))}
                >
                  <Download size={16} />
                  {t('Tutto il piano, con feedback')}
                </button>
              </>
            )}

            {e.role === 'coach' && coachAthleteSources.length > 0 && (
              <div className="space-y-2 border-t border-outline-variant pt-2">
                <p className="label">{t('Tutti gli atleti')}</p>
                <button className="btn btn-tonal w-full" onClick={doExportAll}>
                  <Download size={16} />
                  {t('Esporta tutti gli atleti ({n} atleti)', { n: coachAthleteSources.length })}
                </button>
              </div>
            )}

            <button className="btn btn-tonal w-full" onClick={() => downloadJSON('trainer-modello-piano.json', templatePlan())}>
              <Download size={16} />
              {t('Scarica il modello (settimana tipo)')}
            </button>
            <p className="text-xs text-on-surface-variant">
              {t('Il file contiene gli allenamenti: condividilo solo con chi vuoi e non metterlo in un repository pubblico.')}
            </p>
          </div>
        ) : !canEdit ? (
          <Notice kind="warn">{t('Il tuo coach non ti ha abilitato a modificare il piano.')}</Notice>
        ) : (
          <div className="space-y-3">
            {e.role === 'coach' && coachAthleteSources.length > 0 && !isMulti && (
              <Field label={t('Destinazione')}>
                <Segmented
                  id="import-scope"
                  value={importScope}
                  onChange={(v) => setImportScope(v as 'selected' | 'all')}
                  options={[
                    { value: 'selected', label: t('Solo {name}', { name: currentDb?.athlete.name ?? t('Atleta') }) },
                    { value: 'all', label: t('Tutti gli atleti ({n})', { n: coachAthleteSources.length }) },
                  ]}
                />
              </Field>
            )}

            {/* Prompt per qualsiasi AI: da un file con un piano già fatto al JSON importabile */}
            <Fold id="import-ai" icon={<Sparkles size={18} />} title={t('Hai già un piano in un file? Fallo convertire da un’AI')} summary={t('Copia un prompt da incollare nella tua AI')}>
              <div className="space-y-2 rounded-2xl bg-success-container p-3">
                <Segmented id="xls-template-year" value={String(tplYear)} onChange={(v) => setTplYear(Number(v))}
                  options={[thisYear, thisYear + 1].map((y) => ({ value: String(y), label: String(y) }))} />
                <button type="button" className="btn btn-tonal w-full" onClick={() => {
                  const bytes = buildExcelTemplate(tplYear, lang() === 'en' ? 'en' : 'it')
                  void saveFile(`${t('programma')}-${tplYear}.xlsx`, new Blob([bytes as BlobPart], { type: XLSX_MIME }), XLSX_MIME)
                }}><FileSpreadsheet size={16} />{t('Scarica il template Excel')}</button>
                <p className="text-xs text-on-surface-variant">{t('Un foglio programma con tutti i giorni dell’anno (scrivi allenamento, risultato e sensazioni) e un foglio di schede «Giorno 1, 2, 3». Compilato così, «Converti un file con l’AI» lo legge sul dispositivo senza usare l’AI.')}</p>
              </div>
              {aiOn && (
                <div className="space-y-2 rounded-2xl bg-secondary-container p-3">
                  <input ref={aiFile} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.txt,.csv,.xlsx,.md,.html,image/*,application/pdf"
                    onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void runAi(f) }} />
                  <button type="button" className="btn btn-filled w-full" disabled={aiBusy} onClick={() => aiFile.current?.click()}>
                    {aiBusy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                    {aiBusy ? (aiPart ? `${t('Sto leggendo il file…')} ${aiPart}` : t('Sto leggendo il file…')) : t('Converti un file con l’AI')}
                  </button>
                  <p className="text-xs text-on-surface-variant">
                    {t('Scegli un PDF, una foto, un CSV o un file Excel (.xlsx): il file viene letto da Gemini (Google; l’Excel diventa prima testo sul tuo dispositivo) e il risultato compare qui sotto per un controllo. Per Word esporta prima in PDF. Massimo 5 MB e poche importazioni al mese.')}
                  </p>
                  {aiLeft && <p className="text-xs font-semibold">{aiLeft}</p>}
                  {localInfo && <p className="text-xs font-semibold" data-testid="excel-local-info">{localInfo}</p>}
                </div>
              )}
              <p className="text-xs text-on-surface-variant">
                {t('Hai un piano in un PDF, Excel, Word, foto o altro file? 1) Copia il prompt. 2) Incollalo nella tua AI (ChatGPT, Claude, Gemini…) e allega il file. 3) Copia il JSON che ti risponde e incollalo qui sotto.')}
              </p>
              <button
                type="button"
                className="btn btn-filled w-full"
                onClick={async () => {
                  const ok = await copyText(buildImportPrompt({ lang: lang(), athleteName: currentDb?.athlete.name, today: todayISO() }))
                  e.notify(ok ? t('Prompt copiato: incollalo nella tua AI e allega il file') : t('Copia non riuscita'), ok ? 'ok' : 'err')
                }}
              >
                <Copy size={16} />
                {t('Copia il prompt per l’AI')}
              </button>
              <details className="text-body-small">
                <summary className="cursor-pointer py-1 font-semibold text-primary">{t('Mostra il prompt')}</summary>
                <div className="mt-2">
                  <TextArea
                    readOnly
                    code
                    aria-label={t('Prompt per l’AI')}
                    value={buildImportPrompt({ lang: lang(), athleteName: currentDb?.athlete.name, today: todayISO() })}
                    onFocus={(ev) => ev.currentTarget.select()}
                  />
                </div>
              </details>
              <p className="text-body-small text-on-surface-variant">{t('L’AI vede il contenuto del file: se contiene dati personali, usa un servizio di cui ti fidi.')}</p>
            </Fold>

            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (ev) => {
                const f = ev.target.files?.[0]
                if (f) setText(await readFileText(f))
                ev.target.value = ''
              }}
            />
            <button type="button" className="btn btn-tonal w-full" onClick={() => file.current?.click()}>
              <FileUp size={18} />
              {t('Scegli un file JSON')}
            </button>
            <TextArea label={t('…oppure incolla il JSON')} code value={text} onChange={(ev) => setText(ev.target.value)} />

            {e.role === 'coach' && gymSheets.length > 0 && sheetsDoneFor !== text && (
              <Notice kind="trf">
                <p>{gymSheets.length === 1 ? t('Nel file c’è anche 1 scheda di potenziamento: non è un giorno del piano.') : t('Nel file ci sono anche {n} schede di potenziamento: non sono giorni del piano.', { n: gymSheets.length })}</p>
                <button type="button" className="btn btn-tonal mt-2 w-full" onClick={() => { for (const x of gymSheets) e.saveTemplateRaw(x); setSheetsDoneFor(text); e.notify(gymSheets.length === 1 ? t('Importata 1 scheda') : t('Importate {n} schede', { n: gymSheets.length })) }}>
                  {t('Importa anche le schede nella libreria')}
                </button>
              </Notice>
            )}

            {multiInfo && multiInfo.athletes.length > 0 && (
              <Notice kind="trf">
                {t('File multi-atleta rilevato: {n} atleti ({names})', {
                  n: multiInfo.athletes.length,
                  names: multiInfo.athletes.map((a) => a.athleteName).join(', '),
                })}
              </Notice>
            )}

            <TextField type="date" label={t('Lunedì della settimana di partenza')} value={start} onChange={(ev) => ev.target.value && setStart(ev.target.value)} />
            <p className="text-xs text-on-surface-variant">
              {t(
                'Le sessioni con "day" (1-7) partono da questa settimana; quelle con "date" restano alla loro data. Le sessioni vengono aggiunte al piano esistente.',
              )}
            </p>
            <div className="rounded-2xl bg-surface-container-high p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">{t('Sovrascrivi il piano esistente')}</span>
                <Toggle checked={overwrite} onChange={setOverwrite} label={t('Sovrascrivi il piano esistente')} />
              </div>
              <p className="mt-1.5 text-xs text-on-surface-variant">
                {overwrite
                  ? t('Gli allenamenti già presenti nei giorni del file vengono sostituiti (feedback compresi): niente doppioni se reimporti.')
                  : t('Spento: gli allenamenti del file vengono aggiunti a quelli esistenti. Se reimporti lo stesso file, compaiono doppi.')}
              </p>
            </div>
            {err && <Notice kind="exp">{err}</Notice>}
            <button className="btn btn-filled w-full" disabled={!text.trim()} onClick={doImport}>
              {t('Importa nel piano')}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
