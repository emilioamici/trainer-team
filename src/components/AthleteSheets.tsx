import { useEffect, useState } from 'react'
import {
  ArrowUpDown,
  ChartLine,
  Check,
  Copy,
  Mail,
  Palette,
  Share2,
  Smile,
  Trash2,
  User,
} from 'lucide-react'
import { t } from '../i18n'
import { copyText } from '../lib/files'
import { slug } from '../lib/ids'
import { newMeasurement, removeMeasurement, updateAthlete, upsertMeasurement } from '../lib/db'
import { focusText } from '../lib/labels'
import { athleteMascotOf, ATHLETE_MASCOTS, DEFAULT_SPORT, mascotFileOf, parseSport, SPORT_LABEL, SPORTS } from '../lib/mascots'
import { useEngine } from '../state/store'
import type { AthleteMascotId, SportId } from '../types'
import { MeasurementsPanel } from './MeasurementsPanel'
import { Badge, Confirm, Field, Fold, Notice, Sheet, Toggle } from './ui'
import {
  GROUP_COLORS,
  GROUP_ICONS,
  getGroupColor,
  getGroupIcon,
} from '../lib/branding'

// ---------- Selettore mascotte ----------
const mascotLabel = (id: AthleteMascotId) => (id === 'atleta-f' ? t('Ragazza') : t('Ragazzo'))

/** Lo sport (anagrafica dell'atleta) decide la mascotte che l'atleta vede nell'app; il coach sceglie anche ragazzo o ragazza. */
export function SportPicker({ sport, gender, onChange }: { sport: SportId; gender: AthleteMascotId; onChange: (v: { sport: SportId; mascot: AthleteMascotId }) => void }) {
  const opt = (active: boolean) => `relative flex flex-col items-center gap-1 rounded-lg border p-2 transition-all active:scale-95 ${active ? 'border-brand bg-brand/10' : 'border-line bg-bg hover:border-brand/40'}`
  return (
    <div className="space-y-2.5">
      <p className="text-xs text-muted">{t('Lo sport dell’atleta decide la mascotte che vede nell’app: accanto al piano, nel timer e nel suo profilo.')}</p>
      <div role="radiogroup" aria-label={t('Ragazzo o ragazza')} className="grid grid-cols-2 gap-2">
        {ATHLETE_MASCOTS.map((g) => (
          <button key={g} type="button" role="radio" aria-checked={gender === g} aria-label={mascotLabel(g)} onClick={() => onChange({ sport, mascot: g })} className={`rounded-lg border py-1.5 text-sm font-bold ${gender === g ? 'border-brand bg-brand text-onbrand' : 'border-line bg-bg text-muted'}`}>{mascotLabel(g)}</button>
        ))}
      </div>
      <div role="radiogroup" aria-label={t('Sport')} className="grid grid-cols-2 gap-2.5">
        {SPORTS.map((sp) => {
          const active = sport === sp
          return (
            <button key={sp} type="button" role="radio" aria-checked={active} aria-label={t(SPORT_LABEL[sp])} onClick={() => onChange({ sport: sp, mascot: gender })} className={opt(active)}>
              <img src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(sp, gender)}-bust.webp`} alt="" draggable={false} className="h-24 w-full select-none object-contain object-top" />
              <span className={`text-xs font-bold ${active ? 'text-brand' : 'text-muted'}`}>{t(SPORT_LABEL[sp])}</span>
              {active && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-onbrand"><Check size={12} strokeWidth={3} /></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Selettore colore e icona ----------
export function ColorIconPicker({
  color,
  icon,
  onColorChange,
  onIconChange,
  bare = false,
}: {
  color: string
  icon: string
  onColorChange: (c: string) => void
  onIconChange: (i: string) => void
  /** dentro una sezione collassabile: niente riquadro né titolo propri */
  bare?: boolean
}) {
  const currentColor = getGroupColor(color, false)
  const CurrentIcon = getGroupIcon(icon, false)

  return (
    <div className={bare ? 'space-y-2.5' : 'space-y-2.5 rounded-2xl border border-line bg-surface p-3'}>
      <div className={`items-center justify-between ${bare ? 'hidden' : 'flex'}`}>
        <span className="text-xs font-bold uppercase tracking-wide text-muted">
          {t('Icona e Colore dell’atleta')}
        </span>
        <div className="flex items-center gap-1.5">
          <span className={`flex h-7 w-7 items-center justify-center rounded-xl border ${currentColor.bg} ${currentColor.border}`}>
            <CurrentIcon size={16} className={currentColor.text} />
          </span>
          <span className="text-xs font-semibold text-ink">{currentColor.name}</span>
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t('Colore tema:')}</span>
        <div className="flex flex-wrap items-center gap-2.5 py-1">
          {GROUP_COLORS.map((c) => {
            const active = color === c.id
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onColorChange(c.id)}
                title={c.name}
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all active:scale-90 ${
                  active
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-surface shadow-sm scale-105'
                    : 'opacity-85 hover:opacity-100 hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              >
                {active && <Check size={13} className="text-white drop-shadow-sm" strokeWidth={3} />}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[11px] font-semibold text-muted">{t('Icona:')}</span>
        <div className="flex flex-wrap items-center gap-2 py-1">
          {GROUP_ICONS.map((i) => {
            const IconComp = i.icon
            const active = icon === i.id
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => onIconChange(i.id)}
                title={i.label}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-90 ${
                  active
                    ? 'border-brand bg-brand text-onbrand shadow-sm scale-105'
                    : 'border-line bg-bg text-muted hover:border-brand/40 hover:text-ink hover:scale-105'
                }`}
              >
                <IconComp size={16} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ---------- Creazione nuovo atleta ----------
export function NewAthleteSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (sourceId: string) => void
}) {
  const e = useEngine()
  const [name, setName] = useState('')
  const [focus, setFocus] = useState('')
  const [color, setColor] = useState('yellow')
  const [icon, setIcon] = useState('trophy')
  const [sport, setSport] = useState<SportId>(DEFAULT_SPORT)
  const [gender, setGender] = useState<AthleteMascotId>('atleta')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  const valid = name.trim().length > 0 && (!email.trim() || /^\S+@\S+\.\S+$/.test(email.trim()))

  const go = async () => {
    setBusy(true)
    const s = await e.addAthlete({
      name,
      focus: focus.trim() || t('Atleta individuale'),
      email,
      color,
      icon,
      sport,
      mascot: gender,
    })
    setBusy(false)
    setName('')
    setFocus('')
    setSport(DEFAULT_SPORT)
    setGender('atleta')
    setColor('yellow')
    setIcon('trophy')
    setEmail('')
    onClose()
    onCreated(s.id)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Nuovo atleta')}
      footer={
        <button className="btn btn-primary w-full !py-3" disabled={!valid || busy} onClick={go}>
          {t('Crea atleta')}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <Field label={t('Sport')}>
          <SportPicker sport={sport} gender={gender} onChange={(v) => { setSport(v.sport); setGender(v.mascot) }} />
        </Field>

        <Field label={t('Nome atleta')}>
          <input
            className="input"
            placeholder={t('es. Lorenzo Sarti')}
            value={name}
            onChange={(ev) => setName(ev.target.value)}
            autoFocus
          />
        </Field>

        <Field label={t('Categoria / Obiettivo')}>
          <input
            className="input"
            placeholder={t('es. Mezza maratona · Potenza & Prevenzione')}
            value={focus}
            onChange={(ev) => setFocus(ev.target.value)}
          />
        </Field>

        <ColorIconPicker color={color} icon={icon} onColorChange={setColor} onIconChange={setIcon} />

        <Field label={t('Email Google dell’atleta (facoltativa per invito)')}>
          <input
            className="input"
            type="email"
            placeholder="atleta@gmail.com"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
            autoCapitalize="none"
          />
        </Field>
        <p className="text-xs text-muted">
          {t(
            'L’atleta potrà collegarsi con il proprio account Google, consultare gli esercizi e i carichi assegnati (es. manubri 12kg) e registrare i feedback.'
          )}
        </p>
      </div>
    </Sheet>
  )
}

// ---------- Gestione / Modifica atleta o gruppo esistente ----------
export function ManageAthleteSheet({
  sourceId,
  onClose,
  onOpenImportExport,
}: {
  sourceId: string | null
  onClose: () => void
  onOpenImportExport?: (sourceId: string) => void
}) {
  const e = useEngine()
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [emailInput, setEmailInput] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  const src = sourceId ? e.sources().find((s) => s.id === sourceId) : null
  const db = sourceId ? e.dbOf(sourceId) : null
  const real = src?.kind === 'coach-athlete'
  const athleteId = src?.id.replace('athlete:', '') ?? ''
  const info = real ? e.inviteInfo(athleteId) : null
  const entry = real ? e.registry.athletes.find((x) => x.athleteId === athleteId) : null
  useEffect(() => { if (entry?.fileId) void e.registerHouses(false, entry.fileId) }, [entry?.fileId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Atleta singolo: se il piano è già condiviso si nasconde il codice e si offre «Annulla condivisione» (i gruppi restano come prima)
  const [shares, setShares] = useState<{ id: string; email: string; role: string }[] | null>(null)
  const [askUnshare, setAskUnshare] = useState(false)
  const checkShares = !!real && !!entry?.fileId && e.isAuthed()
  const loadShares = () => { if (!checkShares) { setShares(null); return } e.sharedWith(athleteId).then(setShares).catch(() => setShares([])) }
  useEffect(() => { setShares(null); loadShares() }, [sourceId, entry?.fileId, checkShares]) // eslint-disable-line react-hooks/exhaustive-deps
  const sharedNow = checkShares && (shares?.length ?? 0) > 0
  const checking = checkShares && shares === null

  const patch = (p: Parameters<typeof updateAthlete>[1]) =>
    src && e.mutate(src.id, (d) => updateAthlete(d, p, e.by()))

  const inviteCode =
    info?.code || (real ? athleteId : `DEMO-${slug(db?.athlete.name ?? 'atleta')}`)
  const inviteUrl = info?.link || `${location.origin}${location.pathname}#join=${inviteCode}`

  const inviteByEmail = async () => {
    const targetEmail = emailInput.trim() || db?.athlete.email || ''
    if (!targetEmail) return
    setBusy(true)
    setErr('')
    try {
      if (targetEmail !== db?.athlete.email) {
        patch({ email: targetEmail.toLowerCase() })
      }
      const r = await e.inviteAthlete(athleteId)
      e.notify(
        r.emailed
          ? t('Invito inviato: il file è stato condiviso con l’atleta')
          : t('Invito pronto: copia il link o il codice')
      )
    } catch (x) {
      setErr(x instanceof Error ? x.message : String(x))
    }
    setBusy(false)
  }

  const copy = async (s: string) =>
    e.notify((await copyText(s)) ? t('Copiato') : t('Copia non riuscita'), 'info')

  const share = (link: string) => {
    if (navigator.share) {
      void navigator
        .share({ title: 'Trainer Team', text: t('Ecco il tuo piano di allenamento'), url: link })
        .catch(() => undefined)
    } else {
      void copy(link)
    }
  }

  return (
    <>
      <Sheet open={!!src && !!db} onClose={onClose} title={db?.athlete.name ?? ''}>
        {src && db && (
          <div className="space-y-4 pb-2">
            <div className="flex items-center gap-2">
              <Badge className="shrink-0 whitespace-nowrap bg-warn/15 text-warn font-bold">
                <User size={12} />
                {t('Atleta individuale')}
              </Badge>
              {db.athlete.schedule && <span className="text-xs text-muted">{db.athlete.schedule}</span>}
            </div>

            <Field label={t('Nome atleta')}>
              <input
                className="input"
                value={db.athlete.name}
                onChange={(ev) => patch({ name: ev.target.value })}
              />
            </Field>

            {/* Goal spostato subito sotto il nome */}
            <Field label={t('Obiettivo / Programma atletico')}>
              <input
                className="input"
                value={focusText(db.athlete.focus)}
                onChange={(ev) => patch({ focus: ev.target.value })}
              />
            </Field>

            {/* Icona e colore personalizzato (sezione collassabile) */}
            <Fold id="ath-style" icon={<Palette size={18} />} title={t('Icona e Colore dell’atleta')}
              summary={(() => {
                const c = getGroupColor(db.athlete.color ?? 'yellow', false)
                const I = getGroupIcon(db.athlete.icon ?? 'trophy', false)
                return <><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border ${c.bg} ${c.border}`}><I size={12} className={c.text} /></span><span className="truncate">{c.name}</span></>
              })()}>
              <ColorIconPicker
                bare
                color={db.athlete.color ?? 'yellow'}
                icon={db.athlete.icon ?? 'trophy'}
                onColorChange={(c) => patch({ color: c })}
                onIconChange={(i) => patch({ icon: i })}
               
              />
            </Fold>

            {/* Mascotte che vedrà l'atleta (o il gruppo) */}
            <Fold id="ath-mascot" icon={<Smile size={18} />} title={t('Sport e mascotte')} summary={<span className="truncate">{t(SPORT_LABEL[parseSport(db.athlete.sport) ?? DEFAULT_SPORT])} · {mascotLabel(athleteMascotOf(db.athlete.mascot))}</span>}>
              <SportPicker sport={parseSport(db.athlete.sport) ?? DEFAULT_SPORT} gender={athleteMascotOf(db.athlete.mascot)} onChange={(v) => patch({ sport: v.sport, mascot: v.mascot })} />
            </Fold>

            {/* Test fisici e misurazioni (atleti individuali) con grafico dell'andamento */}
            {(
              <Fold id="ath-tests" icon={<ChartLine size={18} />} title={t('Test e misurazioni')}
                summary={<span className="truncate">{(db.measurements?.length ?? 0) ? t('{n} misurazioni', { n: db.measurements!.length }) : t('Nessuna misurazione')}</span>}>
                <MeasurementsPanel
                  measurements={db.measurements ?? []}
                  editable
                  onAdd={(m) => src && e.mutate(src.id, (d) => upsertMeasurement(d, newMeasurement(m), e.by()))}
                  onRemove={(id) => src && e.mutate(src.id, (d) => removeMeasurement(d, id, e.by()))}
                />
              </Fold>
            )}

            {/* Atleta singolo già condiviso: niente codice, solo «Annulla condivisione» */}
            {checking && <p className="px-1 text-xs text-muted">{t('Controllo della condivisione…')}</p>}
            {sharedNow && (
              <section className="space-y-3 rounded-2xl border border-line bg-surface p-3.5">
                <div className="flex items-center gap-2">
                  <Share2 size={18} className="text-brand" />
                  <span className="text-sm font-bold">{t('Piano condiviso')}</span>
                  <Badge className="bg-inc/15 text-[10px] font-bold text-inc"><Check size={10} />{t('Condiviso')}</Badge>
                </div>
                <p className="break-all text-xs text-muted">{t('Condiviso con {list}', { list: (shares ?? []).map((x) => x.email).join(', ') })}</p>
                <p className="text-xs text-muted">{t('Il codice non serve più. Se annulli la condivisione l’atleta perde subito l’accesso al piano; potrai invitarlo di nuovo.')}</p>
                <button type="button" className="btn btn-danger w-full" disabled={busy} onClick={() => setAskUnshare(true)}>{t('Annulla condivisione')}</button>
              </section>
            )}
            {/* Condivisione codice invito (come in clean-duo, meal-duo e money-duo) */}
            {!sharedNow && !checking && (
            <Fold id="ath-invite" defaultOpen icon={<Share2 size={18} />} title={t('Codice invito per l’atleta')}
              summary={entry?.invitedAt ? <span className="inline-flex items-center gap-1 font-semibold text-inc"><Check size={12} />{t('Invitato')}</span> : t('Codice, link ed email')}>
              {entry?.invitedAt && (
                <Badge className="bg-inc/15 text-[10px] font-bold text-inc">
                  <Check size={10} />
                  {t('Invitato')}
                </Badge>
              )}
              <div>
                <label className="label !mt-0 !text-[11px]">{t('Codice invito')}</label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    className="input flex-1 select-all font-mono !py-1.5 !text-xs"
                    value={inviteCode}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className="btn btn-soft !px-3 !py-1.5"
                    aria-label={t('Copia codice')}
                    onClick={async () => {
                      const ok = await copyText(inviteCode)
                      if (ok) {
                        setCopiedCode(true)
                        setTimeout(() => setCopiedCode(false), 1500)
                        e.notify(t('Codice copiato negli appunti'))
                      }
                    }}
                  >
                    {copiedCode ? <Check size={15} className="text-inc" /> : <Copy size={15} />}
                  </button>
                </div>
                <p className="mt-1 px-1 text-xs text-muted">
                  {t(
                    'Il codice da dare all’atleta: dopo l’accesso lo incolla in «Collegati a un Coach».'
                  )}
                </p>
                {real && entry?.shareClosed && (
                  <div className="mt-1 space-y-2">
                    <Notice kind="warn">{t('La condivisione è stata annullata: il codice non è attivo. Invita di nuovo l’atleta con l’email qui sotto, oppure riattiva il codice.')}</Notice>
                    <button type="button" className="btn btn-soft w-full" disabled={busy} onClick={async () => { await e.reopenShare(athleteId); e.notify(t('Codice riattivato')) }}>{t('Riattiva il codice')}</button>
                  </div>
                )}
                {real && !entry?.shareClosed && (e.bridgeReady()
                  ? <p className="mt-1 px-1 text-xs text-inc">{t('Il codice basta: il file viene condiviso in automatico con l’account Google di chi lo inserisce. Chi ha il codice può entrare: non pubblicarlo.')}</p>
                  : <Notice kind="warn">{t('Il solo codice non basta: serve il server (Worker) con il ponte e il tuo accesso persistente. Altrimenti inserisci l’email Google dell’atleta qui sotto e tocca «Invia».')}</Notice>)}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-soft flex-1 !py-2 !text-xs"
                  onClick={async () => {
                    const ok = await copyText(inviteUrl)
                    if (ok) {
                      setCopiedLink(true)
                      setTimeout(() => setCopiedLink(false), 1500)
                      e.notify(t('Link invito copiato'))
                    }
                  }}
                >
                  {copiedLink ? <Check size={14} className="text-inc" /> : <Copy size={14} />}
                  {t('Copia link')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary flex-1 !py-2 !text-xs"
                  onClick={() => share(inviteUrl)}
                >
                  <Share2 size={14} />
                  {t('Condividi')}
                </button>
              </div>

              {real && (
                <div className="space-y-2 border-t border-line/60 pt-2.5">
                  <label className="label !mt-0 !text-[11px]">
                    {t('Invia invito via email (Google Drive)')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="input flex-1 !py-1.5 !text-xs"
                      type="email"
                      placeholder={t('Email Google dell’atleta')}
                      defaultValue={db.athlete.email ?? ''}
                      onChange={(ev) => setEmailInput(ev.target.value.trim().toLowerCase())}
                    />
                    <button
                      type="button"
                      className="btn btn-soft whitespace-nowrap !px-3 !py-1.5 !text-xs"
                      disabled={busy || !e.isAuthed()}
                      onClick={inviteByEmail}
                    >
                      <Mail size={14} />
                      {t('Invia')}
                    </button>
                  </div>
                  {!e.isAuthed() ? (
                    <p className="text-xs text-warn">
                      {t('Collega prima Google nelle Impostazioni per inviare inviti automatici via Drive.')}
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      {t('L’invito via email condivide direttamente il file su Google Drive dell’atleta.')}
                    </p>
                  )}
                </div>
              )}
            </Fold>
            )}

            {(
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-bg p-3">
                <div>
                  <p className="font-semibold">{t('L’atleta può modificare gli allenamenti')}</p>
                  <p className="text-xs text-muted">
                    {t('Se spento, l’atleta vede il piano e registra i completamenti e i feedback.')}
                  </p>
                </div>
                <Toggle
                  checked={db.athlete.athleteCanEdit}
                  onChange={(v) => patch({ athleteCanEdit: v })}
                  label={t('L’atleta può modificare gli allenamenti')}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-bg p-3">
              <div>
                <p className="font-semibold">{t('L’atleta può collegare Strava')}</p>
                <p className="text-xs text-muted">{t('Se acceso, l’atleta può collegare il suo profilo Strava e compilare il feedback dalle attività. L’app Strava ha un numero limitato di atleti: abilita solo chi serve.')}</p>
              </div>
              <Toggle
                checked={db.athlete.stravaEnabled === true}
                onChange={(v) => patch({ stravaEnabled: v })}
                label={t('L’atleta può collegare Strava')}
              />
            </div>

            <div className="space-y-2">
              <p className="label">{t('Piano di allenamento (JSON)')}</p>
              <button
                className="btn btn-soft w-full"
                onClick={() => {
                  onOpenImportExport?.(src.id)
                  onClose()
                }}
              >
                <ArrowUpDown size={16} />
                {t('Importa / Esporta piano')}
              </button>
            </div>

            {real && (
              <div className="space-y-2 pt-2">
                {err && <Notice kind="exp">{err}</Notice>}
                <button className="btn btn-danger w-full" onClick={() => setAsk(true)}>
                  <Trash2 size={16} />
                  {t('Rimuovi atleta')}
                </button>
              </div>
            )}
            {!real && (
              <Notice kind="trf">{t('Esempio dimostrativo: serve solo per provare l’app.')}</Notice>
            )}
          </div>
        )}
      </Sheet>
      <Confirm
        open={askUnshare}
        title={t('Annullare la condivisione?')}
        text={t('L’atleta perde subito l’accesso al piano e il codice smette di funzionare. Il piano resta tuo e puoi invitarlo di nuovo quando vuoi.')}
        confirmLabel={t('Annulla condivisione')}
        onConfirm={async () => {
          setBusy(true)
          try { const n = await e.unshare(athleteId); e.notify(t('Condivisione annullata ({n})', { n })); loadShares() } catch (x) { setErr(x instanceof Error ? x.message : String(x)) }
          setBusy(false)
        }}
        onClose={() => setAskUnshare(false)}
      />
      <Confirm
        open={ask}
        title={t('Rimuovere l’atleta?')}
        text={t(
          'L’elemento sparirà dalla tua lista. Il file su Drive non viene cancellato: puoi toglierne l’accesso da Drive.'
        )}
        confirmLabel={t('Rimuovi')}
        onConfirm={() => {
          e.removeAthlete(athleteId)
          onClose()
        }}
        onClose={() => setAsk(false)}
      />
    </>
  )
}
