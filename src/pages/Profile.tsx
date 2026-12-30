import { useEffect, useRef, useState, type ComponentType } from 'react'
import { ArrowDown, ArrowUp, Bell, Cloud, Compass, Database, Info, Instagram, Link2, ListOrdered, LogOut, Megaphone, Palette, RefreshCw, Smartphone, UserRound, Users } from 'lucide-react'
import { ABOUT, aboutLinks, type AboutLinkId } from '../lib/about'
import { LinkedinFilled } from '../components/BrandIcons'
import { promptInstall, useInstallState } from '../lib/install'
import { APP_VERSION } from '../lib/version'
import { t, lang, getLangPref, setLangPref, type LangPref, useLangPref } from '../i18n'
import { Mascot } from '../components/Mascot'
import { kindIcon, SyncBadge, useActive } from '../components/common'
import { Accordion, Badge, Confirm, Field, Notice, PageHeader, Segmented, Sheet, TextField, Toggle } from '../components/ui'
import { applyTheme, getTheme, type ThemePref } from '../lib/theme'
import { DEFAULT_COLORS, getPalette, PALETTES, paletteColors, type PaletteId } from '../lib/palette'
import { clearPendingJoin, pendingJoin } from '../lib/invite'
import { downloadJSON, readFileText } from '../lib/files'
import { slug } from '../lib/ids'
import { updateAthlete } from '../lib/db'
import { fmtDay } from '../lib/dates'
import { config, pickerAvailable } from '../services/googleDriveService'
import { isIos, isStandalone, pushSupported } from '../services/pushService'
import { saveWorkerCfg, vapidKey, workerUrl } from '../services/workerService'
import { StravaLogo } from '../components/StravaBadge'
import { connectStrava, disconnectStrava, stravaStatus } from '../services/stravaService'
import type { UserRole } from '../types'

const ABOUT_ICONS: Record<AboutLinkId, ComponentType<{ size?: string | number; className?: string }>> = { linkedin: LinkedinFilled, instagram: Instagram }

export function SettingsContent({ onOpenTour, onOpenNews, onOpenInstall }: { onOpenTour?: () => void; onOpenNews?: () => void; onOpenInstall?: () => void }) {
  const { e, src, db } = useActive()
  const inst = useInstallState()
  const [logoutAsk, setLogoutAsk] = useState(false)
  useLangPref()
  const [theme, setTheme] = useState<ThemePref>(getTheme)
  const [palette, setPalette] = useState<PaletteId>(getPalette)
  const [name, setName] = useState(e.profileName)
  const [code, setCode] = useState(() => pendingJoin() ?? '')
  const [linking, setLinking] = useState(false)
  const [linkErr, setLinkErr] = useState('')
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

  useEffect(() => { void e.checkInvites(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const st = src ? e.statusOf(src.id) : null
  const personal = e.dbOf('personal')
  const linked = e.sources().filter((s) => s.kind === 'linked')

  const pickTheme = (p: ThemePref) => {
    setTheme(p)
    applyTheme(p, palette)
  }
  const pickPalette = (id: PaletteId) => {
    setPalette(id)
    applyTheme(theme, id)
  }
  const doLink = async () => {
    setLinking(true)
    setLinkErr('')
    try {
      await e.linkCoach(code)
      clearPendingJoin()
      setCode('')
      e.notify(t('Collegato! Ora vedi il piano del tuo coach.'))
    } catch (x) {
      setLinkErr(x instanceof Error ? x.message : String(x))
    }
    setLinking(false)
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
        <p className="text-title-medium text-on-surface">{(e.inviteOnly() && e.role === 'athlete' ? e.athleteProfile().name : e.profileName) || (e.role === 'coach' ? t('Coach') : t('Atleta'))}</p>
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

      {(e.role === 'coach' || e.canBeCoach() || !e.inviteOnly()) && <Accordion id="role" icon={<Users size={22} />} title={t('Ruolo')} summary={e.role === 'coach' ? t('Coach') : t('Atleta')} defaultOpen>
        <Segmented id="role" value={e.role} onChange={(r: UserRole) => e.setRole(r)} options={[{ value: 'athlete', label: t('Atleta') }, ...(e.canBeCoach() ? [{ value: 'coach' as UserRole, label: t('Coach') }] : [])]} />
        <div className="flex items-center gap-3">
        <Mascot kind="bust" fade className="h-24 shrink-0" />
        <p className="text-body-small text-on-surface-variant">
          {e.role === 'coach'
            ? t('Come coach gestisci gli atleti: ognuno ha un file dedicato sul tuo Drive. Puoi allenare anche te stesso dal tab "Piano" scegliendo "Il mio piano".')
            : t('Come atleta vedi il tuo piano, completi gli allenamenti e lasci feedback. Puoi avere un piano personale e uno o più piani collegati a un coach.')}
        </p>
        </div>
      </Accordion>}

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

      {e.inviteOnly() && e.role === 'athlete' ? (
        <Accordion id="me" icon={<UserRound size={22} />} title={t('Il mio profilo')} summary={e.athleteProfile().name || t('Nome non impostato')}>
          <p className="text-body-medium"><span className="text-on-surface-variant">{t('Nome')}: </span><span className="font-semibold text-on-surface">{e.athleteProfile().name || '—'}</span></p>
          <p className="text-body-medium"><span className="text-on-surface-variant">{t('Disciplina / obiettivo')}: </span><span className="font-semibold text-on-surface">{e.athleteProfile().focus || '—'}</span></p>
          <p className="text-body-small text-on-surface-variant">{t('Nome e disciplina li decide il tuo coach: li vedi aggiornati dopo la sincronizzazione.')}</p>
        </Accordion>
      ) : (
        <Accordion id="me" icon={<UserRound size={22} />} title={t('Il mio profilo')} summary={e.profileName || t('Nome non impostato')}>
          <div className="space-y-3">
            <TextField label={t('Il tuo nome')} value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => name !== e.profileName && e.setProfileName(name.trim())} />
            {personal && <TextField label={t('Disciplina / obiettivo del tuo piano personale')} defaultValue={personal.athlete.focus} placeholder={t('es. Preparazione Atletica Tennis')} onBlur={(ev) => ev.target.value !== personal.athlete.focus && e.mutate('personal', (d) => updateAthlete(d, { focus: ev.target.value.trim() }, e.by()))} />}
          </div>
          <p className="text-body-small text-on-surface-variant">{t('Salvato nel profilo del piano e sincronizzato sui tuoi dispositivi.')}</p>
        </Accordion>
      )}

      {e.sources().length > 1 && (
        <Accordion id="order" icon={<ListOrdered size={22} />} title={t('Ordine dei piani')} summary={t('Principale: {name}', { name: e.sources()[0].name })}>
          <p className="text-body-small text-on-surface-variant">{t('Il primo è il piano principale: è quello che si apre all’avvio dell’app. Usa le frecce per cambiare l’ordine.')}</p>
          <ul className="space-y-2">
            {e.sources().map((s, i, all) => {
              const Icon = kindIcon(s)
              return (
                <li key={s.id} className="flex items-center gap-2 rounded-md bg-surface-container-high p-2.5">
                  <Icon size={16} className="shrink-0 text-on-surface-variant" />
                  <span className="min-w-0 flex-1 truncate text-title-small text-on-surface">{s.kind === 'demo' ? `${s.name} · ${t('demo')}` : s.name}</span>
                  {i === 0 && <Badge className="bg-secondary-container text-on-secondary-container">{t('Principale')}</Badge>}
                  <button type="button" className="icon-btn !h-9 !w-9 disabled:opacity-35" disabled={i === 0} onClick={() => e.movePlan(s.id, -1)} aria-label={t('Sposta su: {name}', { name: s.name })}><ArrowUp size={16} /></button>
                  <button type="button" className="icon-btn !h-9 !w-9 disabled:opacity-35" disabled={i === all.length - 1} onClick={() => e.movePlan(s.id, 1)} aria-label={t('Sposta giù: {name}', { name: s.name })}><ArrowDown size={16} /></button>
                </li>
              )
            })}
          </ul>
        </Accordion>
      )}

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

      <Accordion id="link" icon={<Link2 size={22} />} title={t('Collegati a un Coach')} summary={e.invites.length ? t('{n} inviti ricevuti', { n: e.invites.length }) : linked.length ? linked.map((l) => l.name).join(', ') : t('Nessun piano collegato')} defaultOpen={!!pendingJoin() || e.invites.length > 0}>
        {e.invites.map((h) => (
          <div key={h.id} className="flex items-center justify-between gap-2 rounded-md bg-secondary-container p-3 text-on-secondary-container">
            <span className="min-w-0"><span className="block text-label-small opacity-80">{t('Invito dal coach')}</span><span className="block truncate text-title-small">{e.inviteName(h)}</span></span>
            <button type="button" className="btn btn-filled !h-9" disabled={linking} onClick={async () => { setLinking(true); setLinkErr(''); try { await e.linkCoach(h.id); e.notify(t('Collegato! Ora vedi il piano del tuo coach.')) } catch (x) { setLinkErr(x instanceof Error ? x.message : String(x)) } setLinking(false) }}>{t('Collega')}</button>
          </div>
        ))}
        <TextField label={t('Link d’invito o codice')} code value={code} onChange={(ev) => setCode(ev.target.value)} placeholder="https://…#join=…" autoCapitalize="none" autoCorrect="off" />
        {pendingJoin() && <Notice kind="trf">{t('Invito rilevato dal link: tocca "Collega" (serve essere collegati a Google con l’account invitato).')}</Notice>}
        {!e.workerHealth?.bridge && !pickerAvailable() && <Notice kind="warn">{t('Senza il server (Worker) il coach deve condividere il file con la tua email Google; in alternativa servono API key e App ID del Google Picker (vedi README).')}</Notice>}
        {e.workerHealth?.bridge && <p className="text-body-small text-on-surface-variant">{t('Basta il codice: il coach lo ha già collegato al server e il file viene condiviso in automatico con il tuo account Google.')}</p>}
        {linkErr && <Notice kind="exp">{linkErr}</Notice>}
        <button type="button" className="btn btn-filled w-full" disabled={!code.trim() || linking} onClick={doLink}>{linking ? t('Collego…') : t('Collega')}</button>
        {linked.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-container-high p-3">
            <span className="min-w-0 truncate text-title-small text-on-surface">{l.name}</span>
            <button type="button" className="btn btn-outlined btn-danger !h-9" onClick={() => e.unlinkCoach(l.id)}>{t('Scollega')}</button>
          </div>
        ))}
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
        {!(e.inviteOnly() && e.role === 'athlete') && <div className="flex items-center justify-between gap-3 rounded-md bg-surface-container-high p-3">
          <span className="text-title-small text-on-surface">{t('Mostra i dati demo')}</span>
          <Toggle checked={e.demoEnabled} onChange={(v) => e.setDemo(v)} label={t('Mostra i dati demo')} />
        </div>}
        {e.demoEnabled && !(e.inviteOnly() && e.role === 'athlete') && <button type="button" className="btn btn-tonal w-full" onClick={() => void e.resetDemo().then(() => e.notify(t('Dati demo ripristinati')))}>{t('Ripristina dati demo')}</button>}
      </Accordion>

      <Accordion id="about" icon={<Info size={22} />} title={t('Info sull’app')} summary={t('Versione {v}', { v: APP_VERSION })}>
        <div className="flex items-center gap-3">
          <img src={`${import.meta.env.BASE_URL}brand/logo-mark.png`} alt="" draggable={false} className="h-14 w-14 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="text-title-large font-semibold leading-tight text-on-surface">Trainer Team</p>
            <p className="text-label-medium text-primary">{t('Versione {v}', { v: APP_VERSION })}</p>
            <p className="text-body-small text-on-surface-variant">{t('L’app per coach e atleti')}</p>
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
