import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Bell, Check, Cloud, Compass, Database, FileSpreadsheet, Info, Instagram, LogOut, Megaphone, Palette, RefreshCw, Smartphone, Smile, UserRound } from 'lucide-react'
import { ABOUT, aboutLinks, type AboutLinkId } from '../lib/about'
import { LinkedinFilled } from '../components/BrandIcons'
import { promptInstall, useInstallState } from '../lib/install'
import { APP_VERSION } from '../lib/version'
import { t, lang, getLangPref, setLangPref, type LangPref, useLangPref } from '../i18n'
import { Mascot } from '../components/Mascot'
import { SyncBadge, useActive } from '../components/common'
import { Accordion, Confirm, Field, Notice, PageHeader, Segmented, Sheet, TextField, Toggle } from '../components/ui'
import { applyTheme, getTheme, type ThemePref } from '../lib/theme'
import { DEFAULT_COLORS, getPalette, PALETTES, paletteColors, type PaletteId } from '../lib/palette'
import { downloadJSON, readFileText } from '../lib/files'
import { slug } from '../lib/ids'
import { updateAthlete } from '../lib/db'
import { fmtDay } from '../lib/dates'
import { ATHLETE_MASCOTS, mascotFileOf, SPORT_LABEL, SPORTS } from '../lib/mascots'
import { config, pickerAvailable } from '../services/googleDriveService'
import { extractSpreadsheetId, isSheetAccessError, pickSpreadsheet, SheetsScopeError } from '../services/googleSheetsService'
import { isIos, isStandalone, pushSupported } from '../services/pushService'
import { saveWorkerCfg, vapidKey, workerUrl } from '../services/workerService'
import { StravaLogo } from '../components/StravaBadge'
import { connectStrava, disconnectStrava, stravaStatus } from '../services/stravaService'

const ABOUT_ICONS: Record<AboutLinkId, ComponentType<{ size?: string | number; className?: string }>> = { linkedin: LinkedinFilled, instagram: Instagram }

export function SettingsContent({ onOpenTour, onOpenNews, onOpenInstall }: { onOpenTour?: () => void; onOpenNews?: () => void; onOpenInstall?: () => void }) {
  const { e, src, db } = useActive()
  const inst = useInstallState()
  const [logoutAsk, setLogoutAsk] = useState(false)
  useLangPref()
  const [theme, setTheme] = useState<ThemePref>(getTheme)
  const [palette, setPalette] = useState<PaletteId>(getPalette)
  const [name, setName] = useState(e.profileName)
  const [sheetUrl, setSheetUrl] = useState(() => e.pendingSheet() ?? e.sheetId ?? '')
  const [needRegrant, setNeedRegrant] = useState(false)
  const usePicker = !isIos() && pickerAvailable()
  const [sheetBusy, setSheetBusy] = useState(false)
  const [sheetErr, setSheetErr] = useState('')
  const [cid, setCid] = useState(config.clientId())
  const [api, setApi] = useState(config.apiKey())
  const [app, setApp] = useState(config.appId())
  const [wurl, setWurl] = useState(workerUrl())
  const [vapid, setVapid] = useState(vapidKey())
  const [pushMsg, setPushMsg] = useState('')
  const [pushBusy, setPushBusy] = useState(false)
  const [strava, setStrava] = useState<{ connected: boolean; name: string } | null>(null)
  const [stravaBusy, setStravaBusy] = useState(false)
  const [stravaErr, setStravaErr] = useState('')
  useEffect(() => { if (e.workerHealth?.strava) stravaStatus().then(setStrava).catch(() => setStrava(null)) }, [e.workerHealth?.strava])
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [importMsg, setImportMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const st = src ? e.statusOf(src.id) : null
  const personal = e.dbOf('personal')

  const pickTheme = (p: ThemePref) => {
    setTheme(p)
    applyTheme(p, palette)
  }
  const pickPalette = (id: PaletteId) => {
    setPalette(id)
    applyTheme(theme, id)
  }
  const pickSheetFromDrive = async () => {
    setSheetBusy(true)
    setSheetErr('')
    try {
      const picked = await pickSpreadsheet()
      if (picked) {
        sheetConnected(await e.setSpreadsheet(picked.id, picked.name))
        setSheetUrl(picked.id)
      }
    } catch (x) {
      setSheetErr(x instanceof Error ? x.message : String(x))
    }
    setSheetBusy(false)
  }
  const sheetConnected = (count: number) => {
    if (count > 0) e.notify(t('Foglio Google collegato!'))
    else setSheetErr(t('Foglio collegato, ma non trovo allenamenti: servono la colonna «Data» e la colonna «Allenamento previsto» compilate.'))
  }
  const connectSheetFromInput = async () => {
    setSheetBusy(true)
    setSheetErr('')
    setNeedRegrant(false)
    try {
      try {
        sheetConnected(await e.setSpreadsheet(sheetUrl))
      } catch (x) {
        // il link da solo non dà il permesso di lettura (drive.file): apriamo il selettore su quel foglio, basta un tocco su «Seleziona»
        if (x instanceof SheetsScopeError) { setNeedRegrant(true); throw x }
        const id = extractSpreadsheetId(sheetUrl)
        if (!id || !isSheetAccessError(x) || !usePicker) throw x
        const picked = await pickSpreadsheet(id)
        if (!picked) throw x
        sheetConnected(await e.setSpreadsheet(picked.id, picked.name))
        setSheetUrl(picked.id)
      }
    } catch (x) {
      setSheetErr(x instanceof Error ? x.message : String(x))
    }
    setSheetBusy(false)
  }
  const doImport = async (f: File) => {
    if (!src) return
    try {
      await e.importDb(src.id, JSON.parse(await readFileText(f)), mode)
      setImportMsg(t('Backup importato.'))
    } catch (x) {
      setImportMsg(x instanceof Error ? x.message : t('File non valido'))
    }
  }

  const pc = paletteColors(palette)
  const themeOpt: { id: ThemePref; label: string; bg: string }[] = [
    { id: 'auto', label: t('Automatico'), bg: `linear-gradient(135deg, ${pc.light} 50%, ${pc.dark} 50%)` },
    { id: 'light', label: t('Modalità chiara'), bg: pc.light },
    { id: 'dark', label: t('Modalità scura'), bg: pc.dark },
  ]
  const paletteOpt = [
    { id: 'default' as PaletteId, label: t('Classico'), swatch: ['#1D64EC', DEFAULT_COLORS.dark, DEFAULT_COLORS.light] },
    ...PALETTES.map((p) => ({ id: p.id as PaletteId, label: lang() === 'en' ? p.en : p.it, swatch: p.swatch })),
  ]

  return (
    <div className="space-y-3 pb-4">
      <div className="card-outlined p-4 text-body-medium">
        <p className="text-title-medium text-on-surface">{e.profileName || personal?.athlete.name || t('Atleta')}</p>
        <p className="text-body-small text-on-surface-variant">{e.account?.email ?? t('Non collegato a Google')}</p>
        {e.isAuthed() && <button type="button" className="btn btn-tonal mt-3 w-full" onClick={() => setLogoutAsk(true)}><LogOut size={18} />{t('Esci')}</button>}
      </div>
      <Confirm open={logoutAsk} zIndex={70} title={t('Uscire dall’account?')} text={t('Verrai scollegato da Google su questo dispositivo. Potrai rientrare quando vuoi.')} confirmLabel={t('Esci')} onConfirm={() => void e.disconnect()} onClose={() => setLogoutAsk(false)} />

      {onOpenTour && (
        <div className="card flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="icon-tile">
              <Compass size={20} />
            </span>
            <div>
              <p className="text-title-small text-on-surface">{t('Tour guidato')}</p>
              <p className="text-body-small text-on-surface-variant">{t('Ti accompagno tra le funzioni dell’app, schermata per schermata')}</p>
            </div>
          </div>
          <button type="button" className="btn btn-tonal !h-9 !px-3" onClick={onOpenTour}>
            {t('Avvia')}
          </button>
        </div>
      )}

      {onOpenInstall && inst.offer && (
        <div className="card flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="icon-tile"><Smartphone size={20} /></span>
            <div>
              <p className="text-title-small text-on-surface">{t('Aggiungi alla schermata Home')}</p>
              <p className="text-body-small text-on-surface-variant">{t('Si apre a schermo intero, anche senza connessione')}</p>
            </div>
          </div>
          <button type="button" className="btn btn-tonal !h-9 !px-3" onClick={() => { if (inst.canPrompt) void promptInstall(); else onOpenInstall() }}>
            {inst.canPrompt ? t('Installa') : t('Come fare')}
          </button>
        </div>
      )}

      <Accordion id="sheet" icon={<FileSpreadsheet size={22} />} title={t('Database Google Sheet')} summary={e.sheetId ? (e.sheetName || t('Foglio collegato')) : t('Nessun foglio collegato')} defaultOpen={!e.sheetId}>
        <div className="flex items-center gap-3">
          <Mascot who="coach-run" kind="bust" fade className="h-24 shrink-0" />
          <p className="text-body-small text-on-surface-variant">
            {e.sheetId
              ? t('Collegato a "{name}". L’app legge il programma e la palestra e salva i tuoi feedback nelle colonne C, D, E, F senza toccare RIEPILOGO.', { name: e.sheetName || e.sheetId })
              : usePicker ? t('Scegli il tuo Google Sheet da Google Drive oppure incolla il link/ID del foglio.') : t('Incolla il link del Google Sheet del coach e tocca «Collega».')}
          </p>
        </div>
        {/* su iPhone il selettore di Google non funziona (cookie bloccati): lì si usa solo il link */}
        {usePicker && (
          <button type="button" className="btn btn-filled w-full" disabled={sheetBusy || !e.isAuthed()} onClick={pickSheetFromDrive}>
            <FileSpreadsheet size={18} />
            {sheetBusy ? t('Caricamento...') : t('Scegli da Google Drive')}
          </button>
        )}
        <div className="flex gap-2 items-end">
          <div className="min-w-0 flex-1">
            <TextField label={t('Link o ID Google Sheet')} code value={sheetUrl} onChange={(ev) => setSheetUrl(ev.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." autoCapitalize="none" autoCorrect="off" />
          </div>
          <button type="button" className="btn btn-tonal !h-12 shrink-0" disabled={sheetBusy || !sheetUrl.trim()} onClick={connectSheetFromInput}>
            {t('Collega')}
          </button>
        </div>
        {sheetErr && <Notice kind="exp">{sheetErr}</Notice>}
        {needRegrant && (
          <button type="button" className="btn btn-filled w-full" onClick={() => void e.reconnectGoogle(sheetUrl)}>
            <RefreshCw size={18} />{t('Ricollega Google')}
          </button>
        )}
        {e.sheetId && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-tonal flex-1" disabled={sheetBusy} onClick={() => void e.syncSource('personal')}>
              <RefreshCw size={18} />{t('Sincronizza foglio')}
            </button>
            <button type="button" className="btn btn-outlined btn-danger" onClick={() => { e.clearSpreadsheet(); setSheetUrl('') }}>
              {t('Scollega')}
            </button>
          </div>
        )}
      </Accordion>

      <Accordion id="mascot" icon={<Smile size={22} />} title={t('La tua mascotte')} summary={`${t(SPORT_LABEL[e.athleteSport])} · ${e.athleteMascot === 'atleta' ? t('Ragazzo') : t('Ragazza')}`}>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SPORTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => e.setAthleteMascot(s, e.athleteMascot)}
                className={`rounded-full px-3 py-1.5 text-label-medium font-semibold transition-colors ${
                  e.athleteSport === s
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {t(SPORT_LABEL[s])}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {ATHLETE_MASCOTS.map((m) => {
              const active = e.athleteMascot === m
              const label = m === 'atleta' ? t('Ragazzo') : t('Ragazza')
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => e.setAthleteMascot(e.athleteSport, m)}
                  className={`relative flex flex-col items-center rounded-xl p-3 border-2 transition-all ${
                    active ? 'border-primary bg-primary-container/40' : 'border-outline-variant/40 bg-surface-container-high'
                  }`}
                >
                  {active && (
                    <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                      <Check size={12} />
                    </span>
                  )}
                  <img src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(e.athleteSport, m)}-bust.webp`} alt={label} className="h-20 w-20 object-contain" />
                  <span className="mt-1 text-title-small text-on-surface">{label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </Accordion>

      <Accordion id="look" icon={<Palette size={22} />} title={t('Aspetto')} summary={`${paletteOpt.find((o) => o.id === palette)?.label} · ${themeOpt.find((o) => o.id === theme)?.label} · ${{ auto: t('Lingua automatica'), it: 'Italiano', en: 'English' }[getLangPref()]}`}>
        <div className="grid grid-cols-3 gap-2">
          {themeOpt.map((o) => (
            <button key={o.id} type="button" onClick={() => pickTheme(o.id)} aria-pressed={theme === o.id} className={`option flex-col !items-stretch !gap-1.5 !p-2 text-center text-label-medium ${theme === o.id ? 'option-selected' : ''}`}>
              <span className="block h-12 rounded-sm border border-outline-variant" style={{ background: o.bg }} />
              {o.label}
            </button>
          ))}
        </div>
        <Field label={t('Colori')}>
          <div className="grid grid-cols-2 gap-2">
            {paletteOpt.map((o) => (
              <button key={o.id} type="button" onClick={() => pickPalette(o.id)} aria-pressed={palette === o.id} className={`option flex-col !items-stretch !gap-1.5 !p-2.5 text-left text-label-medium ${palette === o.id ? 'option-selected' : ''}`}>
                <span className="flex h-7 overflow-hidden rounded-sm border border-outline-variant">
                  {o.swatch.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
                </span>
                {o.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('Lingua')}>
          <Segmented id="lang" value={getLangPref()} onChange={(v: LangPref) => setLangPref(v)} options={[{ value: 'auto', label: t('Auto') }, { value: 'it', label: 'Italiano' }, { value: 'en', label: 'English' }]} />
        </Field>
        <p className="text-body-small text-on-surface-variant">{t('Tema e lingua valgono solo per questo dispositivo.')}</p>
      </Accordion>

      <Accordion id="me" icon={<UserRound size={22} />} title={t('Il mio profilo')} summary={e.profileName || personal?.athlete.name || t('Nome non impostato')}>
        <div className="space-y-3">
          <TextField label={t('Il tuo nome')} value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => name !== e.profileName && e.setProfileName(name.trim())} />
          {personal && <TextField label={t('Disciplina / obiettivo del tuo piano personale')} defaultValue={personal.athlete.focus} placeholder={t('es. Corsa 10km')} onBlur={(ev) => ev.target.value !== personal.athlete.focus && e.mutate('personal', (d) => updateAthlete(d, { focus: ev.target.value.trim() }, e.by()))} />}
        </div>
        <p className="text-body-small text-on-surface-variant">{t('Salvato nel profilo del piano e sincronizzato sui tuoi dispositivi.')}</p>
      </Accordion>

      <Accordion id="sync" icon={<Cloud size={22} />} title={t('Sincronizzazione e account')} summary={e.account?.email ?? (e.authState === 'expired' ? t('Sessione scaduta') : t('Non collegato'))} defaultOpen={!e.isAuthed()}>
        {!config.fromBuild() && (
          <div className="space-y-3">
            <TextField label="Google Client ID" code value={cid} onChange={(ev) => setCid(ev.target.value)} onBlur={() => config.save('clientId', cid)} placeholder="1234-abc.apps.googleusercontent.com" autoCapitalize="none" />
            <details className="text-body-medium"><summary className="cursor-pointer py-1 font-semibold text-primary">{t('Opzioni avanzate (Picker, server)')}</summary>
              <div className="mt-3 space-y-3">
                <TextField label={t('Indirizzo del Worker')} code value={wurl} onChange={(ev) => setWurl(ev.target.value)} onBlur={() => { saveWorkerCfg('pushUrl', wurl); location.reload() }} placeholder="https://trainer-team.tuo-account.workers.dev" autoCapitalize="none" />
                <TextField label={t('Chiave VAPID pubblica')} code value={vapid} onChange={(ev) => setVapid(ev.target.value)} onBlur={() => saveWorkerCfg('vapidKey', vapid)} autoCapitalize="none" />
                <TextField label="API key" code value={api} onChange={(ev) => setApi(ev.target.value)} onBlur={() => config.save('apiKey', api)} autoCapitalize="none" />
                <TextField label="App ID (project number)" code value={app} onChange={(ev) => setApp(ev.target.value)} onBlur={() => config.save('appId', app)} inputMode="numeric" />
              </div>
            </details>
          </div>
        )}
        {!config.clientId() && <Notice kind="warn">{t('Inserisci il Client ID OAuth di Google Cloud per attivare la sincronizzazione (vedi README). Senza, l’app funziona solo su questo dispositivo.')}</Notice>}
        <div className="flex flex-wrap gap-2">
          {e.isAuthed()
            ? <button type="button" className="btn btn-outlined btn-danger flex-1" onClick={() => void e.disconnect()}>{t('Scollega account')}</button>
            : <button type="button" className="btn btn-filled flex-1" disabled={!config.clientId()} onClick={() => e.connect()}>{e.authState === 'expired' ? t('Riconnetti Google') : t('Collega Google')}</button>}
          <button type="button" className="btn btn-tonal flex-1" onClick={() => void e.syncAll()}><RefreshCw size={18} />{t('Sincronizza ora')}</button>
        </div>
        {src && st && (
          <div className="space-y-1.5 rounded-md bg-surface-container-high p-3 text-body-medium">
            <p className="text-title-small text-on-surface">{src.name}</p>
            <SyncBadge status={st.status} />
            {st.lastSync && <p className="text-body-small text-on-surface-variant">{t('Ultima sincronizzazione: {date}', { date: `${fmtDay(st.lastSync.slice(0, 10))} ${new Date(st.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` })}</p>}
            {st.error && <p className="text-body-small text-error">{st.error}</p>}
          </div>
        )}
        {!e.cacheOk && <Notice kind="warn">{t('Non riesco a salvare la copia locale: le modifiche restano solo in memoria finché non sono sincronizzate.')}</Notice>}
        <p className="text-body-small text-on-surface-variant">{e.hasPersistentLogin() ? t('Accesso persistente attivo: il token si rinnova da solo, senza popup.') : e.workerHealth?.auth ? t('Accesso persistente disponibile: al prossimo accesso resti collegato.') : t('Senza server l’accesso va rinnovato ogni ora (di solito in automatico).')}</p>
        <p className="text-body-small text-on-surface-variant">{t('L’app vede soltanto i file che crea o che apri con il Picker (permesso "drive.file"). Si sincronizza ogni 2 minuti e dopo ogni modifica; offline lavora sulla copia locale.')}</p>
      </Accordion>

      <Accordion id="push" icon={<Bell size={22} />} title={t('Notifiche')} summary={e.pushOn() ? t('Attive su questo dispositivo') : t('Disattivate')}>
        {!workerUrl() || e.workerHealth?.push === false ? (
          <Notice kind="warn">{t('Le notifiche richiedono il server (Worker) con le chiavi VAPID: vedi worker/README.md.')}</Notice>
        ) : !pushSupported() ? (
          <Notice kind="warn">{isIos() && !isStandalone() ? t('Su iPhone servono iOS 16.4+ e l’app aggiunta alla schermata Home (Condividi → Aggiungi alla schermata Home).') : t('Questo browser non supporta le notifiche push.')}</Notice>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-high p-3">
              <div><p className="text-title-small text-on-surface">{t('Attiva notifiche')}</p><p className="text-body-small text-on-surface-variant">{t('Il coach ti avvisa dei cambi di piano; l’atleta avvisa il coach dei completamenti.')}</p></div>
              <Toggle checked={e.pushOn()} label={t('Attiva notifiche')} onChange={async (v) => { setPushBusy(true); const err = await e.setPush(v); setPushMsg(err ?? ''); setPushBusy(false) }} />
            </div>
            {e.pushOn() && <button type="button" className="btn btn-tonal w-full" disabled={pushBusy} onClick={async () => { setPushBusy(true); setPushMsg(await e.testPush()); setPushBusy(false) }}>{t('Invia una notifica di prova')}</button>}
            {pushMsg && <Notice kind="trf">{pushMsg}</Notice>}
            {isIos() && !isStandalone() && <Notice kind="warn">{t('Su iPhone le notifiche funzionano solo con l’app aggiunta alla schermata Home.')}</Notice>}
            <p className="text-body-small text-on-surface-variant">{t('Il contenuto delle notifiche passa dal server in forma cifrata e non viene conservato. Vale per questo dispositivo.')}</p>
          </>
        )}
      </Accordion>

      <Accordion id="strava" icon={<StravaLogo className="h-6" />} title="Strava" summary={!e.workerHealth?.strava ? t('Non ancora attivo su questo server') : !e.stravaAllowed() && !strava?.connected ? t('Non abilitato dal coach') : strava?.connected ? t('Collegato{name}', { name: strava.name ? ` · ${strava.name}` : '' }) : t('Non collegato')}>
        <p className="text-body-medium text-on-surface">{t('Collega il tuo profilo Strava: nel feedback di una corsa puoi compilare distanza, durata e passo dall’attività, e per le ripetute assegnare i giri a Warm up, Main set e Cool down.')}</p>
        {!e.workerHealth?.strava ? (
          <Notice kind="warn">{workerUrl() ? t('Strava non è ancora attivo su questo server: chi gestisce il Worker deve configurarlo (vedi worker/README.md, sezione Strava).') : t('Strava richiede il server (Worker): vedi worker/README.md.')}</Notice>
        ) : !e.stravaAllowed() && !strava?.connected ? (
          <Notice kind="trf">{t('Il tuo coach non ha ancora abilitato Strava per te: chiediglielo.')}</Notice>
        ) : strava?.connected ? (
          <button type="button" className="btn btn-tonal w-full" disabled={stravaBusy} onClick={async () => { setStravaBusy(true); setStravaErr(''); try { await disconnectStrava(); setStrava({ connected: false, name: '' }) } catch (x) { setStravaErr(x instanceof Error ? x.message : String(x)) } setStravaBusy(false) }}>{t('Scollega Strava')}</button>
        ) : (
          <button type="button" className="btn w-full !bg-[#fc5200] !text-white" disabled={stravaBusy} onClick={async () => { setStravaBusy(true); setStravaErr(''); try { await connectStrava() } catch (x) { setStravaErr(x instanceof Error ? x.message : String(x)); setStravaBusy(false) } }}><StravaLogo className="h-5 brightness-0 invert" />{t('Collega Strava')}</button>
        )}
        {stravaErr && <Notice kind="warn">{stravaErr}</Notice>}
        <p className="text-body-small text-on-surface-variant">{t('L’app legge le tue attività solo quando le scegli tu e copia nel piano soltanto distanza, durata e passo (anche per fase). Giri, frequenza cardiaca e percorso non vengono salvati. Puoi scollegare Strava in qualsiasi momento.')}</p>
        <p className="flex items-center gap-1.5 text-label-small text-on-surface-variant"><StravaLogo className="h-4" />{t('Powered by Strava')}</p>
      </Accordion>

      <Accordion id="data" icon={<Database size={22} />} title={t('Backup e dati')} summary={t('Esporta, importa, dati demo')}>
        {src && db && (
          <>
            <p className="text-body-medium text-on-surface">{t('Piano attivo: {name}', { name: db.athlete.name })}</p>
            <button type="button" className="btn btn-tonal w-full" onClick={() => downloadJSON(`trainer-backup-${slug(db.athlete.name)}.json`, db)}>{t('Esporta backup completo (JSON)')}</button>
            <Segmented id="imp" value={mode} onChange={setMode} options={[{ value: 'merge', label: t('Unisci') }, { value: 'replace', label: t('Sostituisci') }]} />
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(ev) => { const f = ev.target.files?.[0]; if (f) void doImport(f); ev.target.value = '' }} />
            <button type="button" className="btn btn-tonal w-full" onClick={() => file.current?.click()}>{t('Importa backup (JSON)')}</button>
            {importMsg && <Notice kind="trf">{importMsg}</Notice>}
            <p className="text-body-small text-on-surface-variant">{t('Il backup contiene i dati dell’atleta: non metterlo in un repository pubblico.')}</p>
          </>
        )}
        <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-high p-3">
          <span className="text-title-small text-on-surface">{t('Mostra i dati demo')}</span>
          <Toggle checked={e.demoEnabled} onChange={(v) => e.setDemo(v)} label={t('Mostra i dati demo')} />
        </div>
        {e.demoEnabled && <button type="button" className="btn btn-tonal w-full" onClick={() => void e.resetDemo().then(() => e.notify(t('Dati demo ripristinati')))}>{t('Ripristina dati demo')}</button>}
      </Accordion>

      <Accordion id="about" icon={<Info size={22} />} title={t('Info sull’app')} summary={t('Versione {v}', { v: APP_VERSION })}>
        <div className="flex items-center gap-3">
          <Mascot who="coach" kind="bust" className="h-14 w-14 shrink-0" />
          <div className="min-w-0">
            <p className="text-title-large font-semibold leading-tight text-on-surface">Training Plan</p>
            <p className="text-label-medium text-primary">{t('Versione {v}', { v: APP_VERSION })}</p>
            <p className="text-body-small text-on-surface-variant">{t('Il tuo diario di allenamento con Google Sheets e Strava')}</p>
          </div>
        </div>
        {onOpenNews && (
          <button type="button" className="flex w-full items-center justify-between gap-3 rounded-md bg-surface-container-high p-3 text-left" onClick={onOpenNews}>
            <span className="flex items-center gap-2.5">
              <span className="icon-tile"><Megaphone size={18} /></span>
              <span>
                <span className="block text-title-small text-on-surface">{t('Novità')}</span>
                <span className="block text-body-small text-on-surface-variant">{t('Cosa è cambiato negli ultimi aggiornamenti')}</span>
              </span>
            </span>
            <span className="btn btn-tonal !h-9 !px-3">{t('Apri')}</span>
          </button>
        )}
        <div className="space-y-2.5 rounded-md bg-surface-container-high p-3">
          <div>
            <p className="label !mb-0">{t('Creata da')}</p>
            <p className="text-title-small text-on-surface">{ABOUT.author}</p>
          </div>
          <div className="grid grid-cols-1 gap-2 min-[520px]:grid-cols-3">
            {aboutLinks().map((l) => {
              const Icon = ABOUT_ICONS[l.id]
              return (
                <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" aria-label={`${l.label} · ${ABOUT.author}`} className="btn btn-tonal !px-3">
                  <Icon size={16} className="shrink-0" />{l.label}
                </a>
              )
            })}
          </div>
        </div>
      </Accordion>

      <p className="px-2 pt-2 text-center text-body-small text-on-surface-variant">
        {t('I dati stanno nel tuo Google Drive e su questo dispositivo; il server facoltativo non li conserva.')}{' '}
        <a className="font-semibold text-primary underline" href={`${import.meta.env.BASE_URL}privacy.html`}>
          {t('Privacy')}
        </a>
      </p>
    </div>
  )
}

export function SettingsSheet({
  open,
  onClose,
  onOpenTour,
  onOpenNews,
  onOpenInstall,
}: {
  open: boolean
  onClose: () => void
  onOpenTour?: () => void
  onOpenNews?: () => void
  onOpenInstall?: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Impostazioni')}>
      <SettingsContent onOpenTour={onOpenTour} onOpenNews={onOpenNews} onOpenInstall={onOpenInstall} />
    </Sheet>
  )
}

export default function Profile() {
  const { e } = useActive()
  useLangPref()
  return (
    <div>
      <PageHeader title={t('Impostazioni')} sub={e.account?.email ?? t('Non collegato a Google')} />
      <SettingsContent />
    </div>
  )
}
