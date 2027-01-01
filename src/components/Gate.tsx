import { useState } from 'react'
import { Check, LogIn, Sparkles } from 'lucide-react'
import { t } from '../i18n'
import { ATHLETE_MASCOTS, DEFAULT_ATHLETE_MASCOT, DEFAULT_SPORT, mascotFileOf, SPORT_LABEL, SPORTS } from '../lib/mascots'
import { useEngine } from '../state/store'
import type { AthleteMascotId, SportId } from '../types'
import { Mascot } from './Mascot'

/**
 * Schermata di benvenuto per soli atleti: scelta della mascotte e accesso con Google
 * (oppure prova in modalità demo locale).
 */
export function Gate({ mode }: { mode: 'login' | 'relogin' }) {
  const e = useEngine()
  const [sport, setSport] = useState<SportId>(e.athleteSport || DEFAULT_SPORT)
  const [mascot, setMascot] = useState<AthleteMascotId>(e.athleteMascot || DEFAULT_ATHLETE_MASCOT)
  const [busy, setBusy] = useState(false)

  const login = async () => {
    setBusy(true)
    try {
      await e.beginLogin(sport, mascot)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-surface p-4 pt-safe pb-safe">
      <div className="my-auto w-full max-w-md rounded-xl border border-outline-variant/50 bg-surface-container-low p-6 shadow-3">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-container px-3 py-1 text-label-small font-bold uppercase tracking-wider text-on-primary-container">
              <Sparkles className="h-3.5 w-3.5" />
              Training Plan
            </span>
            <h1 className="mt-2 text-headline-small font-bold tracking-tight text-on-surface">
              {mode === 'relogin' ? t('Sessione scaduta') : t('Il tuo allenamento')}
            </h1>
            <p className="mt-1 text-body-medium text-on-surface-variant">
              {mode === 'relogin'
                ? t('Ricollega il tuo account Google per continuare a sincronizzare il foglio.')
                : t('Scegli la tua mascotte, accedi con Google e collega il tuo Google Sheet.')}
            </p>
          </div>
          <div className="shrink-0">
            <Mascot who="coach" kind="bust" className="h-20 w-20" alt="Coach" />
          </div>
        </div>

        {mode === 'login' ? (
          <div className="space-y-4">
            <div>
              <div className="mb-2 text-label-medium font-bold uppercase tracking-wider text-on-surface-variant">
                {t('1. Scegli il tuo sport')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SPORTS.map((s) => {
                  const active = sport === s
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSport(s)}
                      className={`rounded-full px-3.5 py-1.5 text-label-large font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                      }`}
                    >
                      {t(SPORT_LABEL[s])}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-label-medium font-bold uppercase tracking-wider text-on-surface-variant">
                {t('2. Scegli la tua mascotte')}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {ATHLETE_MASCOTS.map((m) => {
                  const active = mascot === m
                  const label = m === 'atleta' ? t('Ragazzo') : t('Ragazza')
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMascot(m)}
                      className={`relative flex flex-col items-center rounded-xl border-2 p-3 transition-colors ${
                        active
                          ? 'border-primary bg-primary-container/35'
                          : 'border-outline-variant/50 bg-surface-container hover:bg-surface-container-high'
                      }`}
                    >
                      {active && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <img
                        src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(sport, m)}-bust.webp`}
                        alt={label}
                        className="h-24 w-24 object-contain"
                      />
                      <span className="mt-1.5 text-title-small font-bold text-on-surface">
                        {label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={login}
                className="btn btn-filled w-full"
              >
                <LogIn className="h-4 w-4" />
                {busy ? t('Accesso in corso...') : t('Accedi con Google')}
              </button>
              <button
                type="button"
                onClick={() => e.skipGate(sport, mascot)}
                className="btn btn-tonal w-full"
              >
                {t('Prova la demo senza account')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={login}
              className="btn btn-filled w-full"
            >
              <LogIn className="h-4 w-4" />
              {busy ? t('Connessione...') : t('Ricollega Google')}
            </button>
            <button
              type="button"
              onClick={() => e.dismissRelogin()}
              className="btn btn-tonal w-full"
            >
              {t('Continua offline')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
