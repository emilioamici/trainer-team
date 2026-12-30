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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color:var(--md-surface)] p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-[28px] bg-[color:var(--md-surface-container-low)] p-6 shadow-md border border-[color:var(--md-outline-variant)]/50 my-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[color:var(--md-primary-container)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[color:var(--md-on-primary-container)]">
              <Sparkles className="w-3.5 h-3.5" />
              Trainer Team
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[color:var(--md-on-surface)]">
              {mode === 'relogin' ? t('Sessione scaduta') : t('Il tuo allenamento')}
            </h1>
            <p className="mt-1 text-sm text-[color:var(--md-on-surface-variant)]">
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
              <div className="text-xs font-bold uppercase tracking-wider text-[color:var(--md-on-surface-variant)] mb-2">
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
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[color:var(--md-primary)] text-[color:var(--md-on-primary)] shadow-sm'
                          : 'bg-[color:var(--md-surface-container-high)] text-[color:var(--md-on-surface-variant)] hover:bg-[color:var(--md-surface-container-highest)]'
                      }`}
                    >
                      {t(SPORT_LABEL[s])}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[color:var(--md-on-surface-variant)] mb-2">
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
                      className={`relative flex flex-col items-center rounded-[22px] p-3 border-2 transition-all ${
                        active
                          ? 'border-[color:var(--md-primary)] bg-[color:var(--md-primary-container)]/40 shadow-sm'
                          : 'border-[color:var(--md-outline-variant)]/40 bg-[color:var(--md-surface-container)] hover:bg-[color:var(--md-surface-container-high)]'
                      }`}
                    >
                      {active && (
                        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--md-primary)] text-[color:var(--md-on-primary)]">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <img
                        src={`${import.meta.env.BASE_URL}brand/mascot-${mascotFileOf(sport, m)}-bust.webp`}
                        alt={label}
                        className="h-24 w-24 object-contain"
                      />
                      <span className="mt-1.5 text-sm font-bold text-[color:var(--md-on-surface)]">
                        {label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={login}
                className="w-full flex items-center justify-center gap-2 rounded-full bg-[color:var(--md-primary)] px-5 py-3.5 text-sm font-bold text-[color:var(--md-on-primary)] shadow-sm hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                {busy ? t('Accesso in corso...') : t('Accedi con Google')}
              </button>
              <button
                type="button"
                onClick={() => e.skipGate(sport, mascot)}
                className="w-full rounded-full bg-[color:var(--md-surface-container-high)] px-5 py-3 text-sm font-semibold text-[color:var(--md-on-surface-variant)] hover:bg-[color:var(--md-surface-container-highest)] transition-colors"
              >
                {t('Prova la demo senza account')}
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={login}
              className="w-full flex items-center justify-center gap-2 rounded-full bg-[color:var(--md-primary)] px-5 py-3.5 text-sm font-bold text-[color:var(--md-on-primary)] shadow-sm hover:opacity-95 transition-all disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {busy ? t('Connessione...') : t('Ricollega Google')}
            </button>
            <button
              type="button"
              onClick={() => e.dismissRelogin()}
              className="w-full rounded-full bg-[color:var(--md-surface-container-high)] px-5 py-3 text-sm font-semibold text-[color:var(--md-on-surface-variant)] hover:bg-[color:var(--md-surface-container-highest)] transition-colors"
            >
              {t('Continua offline')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
