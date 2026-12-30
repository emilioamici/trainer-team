import { useState } from 'react'
import { LogIn, Users, Dumbbell, FlaskConical } from 'lucide-react'
import { t } from '../i18n'
import { config } from '../services/googleDriveService'
import { useEngine } from '../state/store'
import type { UserRole } from '../types'
import { Mascot, SportMascots } from './Mascot'
import { Background, Notice, OptionRow, TextField } from './ui'

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`

/** Schermata iniziale di accesso (primo avvio) e di riaccesso (sessione scaduta). Copre l'app, che resta montata sotto. */
export function Gate({ mode, onLoggedIn }: { mode: 'login' | 'relogin'; onLoggedIn: () => void }) {
  const e = useEngine()
  const [role, setRole] = useState<UserRole>(e.role)
  const [code, setCode] = useState('')
  const [withCode, setWithCode] = useState(() => e.inviteOnly())
  const [busy, setBusy] = useState(false)
  const [cid, setCid] = useState('')
  const configured = !!config.clientId()
  const inviteOnly = e.inviteOnly()

  const go = async () => {
    setBusy(true)
    if (mode === 'relogin') await e.connect()
    else await e.beginLogin(role, withCode ? code : undefined)
    setBusy(false)
    onLoggedIn()
  }

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-surface" role="dialog" aria-label={t('Accesso')}>
      <Background />
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
        <div className="mx-auto mb-4 flex flex-col items-center gap-2 text-center" role="img" aria-label="Trainer Team">
          {role === 'coach' ? <Mascot who="coach" kind="bust" fade className="h-32" /> : <SportMascots className="h-20" />}
          <span className="flex items-center gap-2.5">
            <span className="text-headline-medium font-semibold tracking-tight text-on-surface">Trainer <span className="text-primary">Team</span></span>
          </span>
        </div>

        <div className="space-y-3 rounded-xl bg-surface-container-low p-5 shadow-1">
          {mode === 'relogin' ? (
            <>
              <h1 className="text-headline-small font-semibold text-on-surface">{t('Sessione scaduta')}</h1>
              <p className="text-body-medium text-on-surface-variant">{t('Accedi di nuovo per continuare a sincronizzare. I dati sul dispositivo sono al sicuro.')}</p>
            </>
          ) : (
            <>
              <h1 className="text-headline-small font-semibold text-on-surface">{t('Benvenuto')}</h1>
              <p className="text-body-medium text-on-surface-variant">{t('Accedi con Google per salvare i piani di allenamento sul tuo Drive e sincronizzarli tra i dispositivi.')}</p>
              <div className="space-y-2">
                <OptionRow selected={role === 'athlete'} onClick={() => setRole('athlete')}>
                  <span className="flex items-center gap-3"><Dumbbell size={20} className="text-primary" /><span><span className="block text-title-small">{t('Sono un atleta')}</span><span className="block text-body-small text-on-surface-variant">{t('Segui il tuo piano e registra gli allenamenti')}</span></span></span>
                </OptionRow>
                <OptionRow selected={role === 'coach'} onClick={() => setRole('coach')}>
                  <span className="flex items-center gap-3"><Users size={20} className="text-primary" /><span><span className="block text-title-small">{t('Sono il Coach')}</span><span className="block text-body-small text-on-surface-variant">{t('Gestisci gli atleti e programma i loro allenamenti')}</span></span></span>
                </OptionRow>
              </div>
              {inviteOnly && role === 'athlete' && <Notice kind="trf">{t('Gli atleti entrano solo su invito del coach: accedi con l’account Google che il coach ha invitato (o incolla il suo link).')}</Notice>}
              {role === 'athlete' && (
                <div>
                  {withCode ? (
                    <TextField
                      label={t('Link d’invito o codice')}
                      code
                      value={code}
                      onChange={(ev) => setCode(ev.target.value)}
                      placeholder="https://…#join=…"
                      autoCapitalize="none"
                      autoCorrect="off"
                      helper={t('Accedi con lo stesso account Google a cui il coach ha inviato l’invito: dopo l’accesso ti collego al suo piano.')}
                    />
                  ) : (
                    <button type="button" className="btn btn-text !px-0" onClick={() => setWithCode(true)}>{t('Ho un codice di invito dal mio coach')}</button>
                  )}
                </div>
              )}
            </>
          )}

          {!configured && (
            <div className="space-y-2">
              <Notice kind="warn">{t('Questa versione dell’app non ha il Client ID di Google: controlla la variabile VITE_GOOGLE_CLIENT_ID del repository e rilancia il deploy (vedi README). Per provare, puoi incollarlo qui.')}</Notice>
              <TextField label="Google Client ID" code value={cid} onChange={(ev) => setCid(ev.target.value)} placeholder="1234-abc.apps.googleusercontent.com" autoCapitalize="none" />
              <button type="button" className="btn btn-tonal w-full" disabled={!cid.trim()} onClick={() => { config.save('clientId', cid); location.reload() }}>{t('Salva Client ID')}</button>
            </div>
          )}

          <button type="button" className="btn btn-filled btn-large w-full" disabled={busy || !configured} onClick={go}>
            <LogIn size={20} />{mode === 'relogin' ? t('Riaccedi con Google') : t('Continua con Google')}
          </button>
          {mode === 'relogin'
            ? <button type="button" className="btn btn-text w-full" onClick={() => e.dismissRelogin()}>{t('Continua offline')}</button>
            : inviteOnly ? null : <button type="button" className="btn btn-tonal w-full" onClick={() => e.skipGate(role)}><FlaskConical size={18} />{t('Prova senza account (dati demo)')}</button>}
        </div>

        <p className="mt-5 text-center text-body-small text-on-surface-variant">
          {t('L’app vede solo i file che crea o che apri tu (permesso "drive.file").')} <a className="font-semibold text-primary underline" href={asset('privacy.html')}>{t('Privacy')}</a>
        </p>
      </div>
    </div>
  )
}
