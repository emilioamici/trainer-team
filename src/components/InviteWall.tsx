import { useEffect, useState } from 'react'
import { Loader2, LogOut, RefreshCw } from 'lucide-react'
import { t } from '../i18n'
import { clearPendingJoin, pendingJoin } from '../lib/invite'
import { useEngine } from '../state/store'
import { Mascot } from './Mascot'
import { Field, Notice } from './ui'

/** Atleta con l'accesso fatto ma senza invito: l'app si apre solo con il piano che il coach gli assegna. */
export function InviteWall() {
  const e = useEngine()
  const [code, setCode] = useState(() => pendingJoin() ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [checked, setChecked] = useState(false)

  const check = async () => { setBusy(true); try { await e.checkInvites(true) } finally { setBusy(false); setChecked(true) } }
  useEffect(() => { void check() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const link = async (input: string) => {
    setBusy(true); setErr('')
    try { await e.linkCoach(input); clearPendingJoin(); setCode(''); e.notify(t('Collegato! Ora vedi il piano del tuo coach.')) }
    catch (x) { setErr(x instanceof Error ? x.message : String(x)) }
    setBusy(false)
  }

  return (
    <div className="mt-6 space-y-4 text-center" data-testid="invite-wall">
      <Mascot who="atleta" kind="bust" fade className="mx-auto h-36 drop-shadow-lg" />
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight">{t('Aspetta l’invito del tuo coach')}</h1>
        <p className="text-sm text-muted">{t('L’app si apre solo su invito: è il coach a decidere il tuo piano, il tuo nome e la tua disciplina.')}</p>
      </div>
      <div className="card space-y-3 p-4 text-left">
        <p className="text-sm">{t('Chiedi al coach di invitare questo account Google:')} <span className="break-all font-bold">{e.account?.email ?? '…'}</span></p>
        {e.invites.map((h) => (
          <div key={h.id} className="flex items-center justify-between gap-2 rounded-2xl border border-brand/30 bg-brand/10 p-3">
            <span className="min-w-0"><span className="block text-xs font-semibold text-muted">{t('Invito dal coach')}</span><span className="block truncate text-sm font-bold">{e.inviteName(h)}</span></span>
            <button className="btn btn-primary !py-1.5" disabled={busy} onClick={() => void link(h.id)}>{t('Collega')}</button>
          </div>
        ))}
        {checked && !e.invites.length && <p className="text-xs text-muted">{t('Nessun invito per ora.')}</p>}
        <Field label={t('Link d’invito o codice')}>
          <input className="input" value={code} onChange={(ev) => setCode(ev.target.value)} placeholder="https://…#join=…" autoCapitalize="none" autoCorrect="off" />
        </Field>
        {err && <Notice kind="exp">{err}</Notice>}
        <button className="btn btn-primary w-full" disabled={!code.trim() || busy} onClick={() => void link(code)}>{busy ? t('Collego…') : t('Collega')}</button>
      </div>
      <div className="flex gap-2">
        <button className="btn btn-soft flex-1" disabled={busy} onClick={() => void check()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}{t('Controlla inviti')}</button>
        <button className="btn btn-soft flex-1" onClick={() => void e.disconnect()}><LogOut size={16} />{t('Esci')}</button>
      </div>
    </div>
  )
}
