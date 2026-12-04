import { deviceLang, setLangPref } from '../i18n'
import { Mascot } from './Mascot'
import { Background } from './ui'

/**
 * Prima schermata in assoluto, prima dell'accesso: la lingua. Qui i testi sono nelle due lingue insieme
 * (non si sa ancora quale serva), quindi non passano da t(). Mostrata una volta sola; si cambia da Impostazioni.
 */
export function LanguageGate({ onDone }: { onDone: () => void }) {
  const first = deviceLang()
  const options: { id: 'it' | 'en'; label: string; hint: string }[] = [
    { id: 'it', label: 'Italiano', hint: 'Continua in italiano' },
    { id: 'en', label: 'English', hint: 'Continue in English' },
  ]
  options.sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0)) // in cima la lingua del dispositivo
  const pick = (id: 'it' | 'en') => { setLangPref(id); onDone() }
  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-bg" role="dialog" aria-modal="true" aria-label="Lingua / Language">
      <Background />
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <div className="mx-auto mb-6 flex flex-col items-center gap-3 text-center" role="img" aria-label="Trainer Team">
          <Mascot who="atleta" kind="bust" fade className="h-44 drop-shadow-lg" />
          <span className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B2E35] text-sm font-black tracking-tight text-white ring-1 ring-white/15">FM</span>
            <span className="text-2xl font-black tracking-tight text-ink">Coach</span>
          </span>
        </div>
        <div className="glass-strong space-y-4 rounded-[2rem] p-5">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Scegli la lingua</h1>
            <p className="text-lg font-semibold text-muted">Choose your language</p>
          </div>
          <div className="space-y-2.5">
            {options.map((o, i) => (
              <button key={o.id} type="button" lang={o.id} onClick={() => pick(o.id)} className={`btn w-full !flex-col !gap-0 !py-3.5 ${i === 0 ? 'btn-primary' : 'btn-soft'}`}>
                <span className="text-lg font-extrabold">{o.label}</span>
                <span className="text-xs font-medium opacity-80">{o.hint}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-muted">Potrai cambiarla in ogni momento da Impostazioni · You can change it any time in Settings</p>
        </div>
      </div>
    </div>
  )
}
